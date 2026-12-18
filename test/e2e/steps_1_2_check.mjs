// Browser check of steps 1 (Part A) and 2 (Part B): PRD 5.3, 5.4, 5.5, 6.1,
// 6.2, against a running app and the LOCAL Supabase stack. Prints PASS/FAIL
// lines and exits 1 on any failure. Harness and env vars:
// test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/steps_1_2_check.mjs
//
// It deletes the drafts and users it created. Never point it at a shared or
// production database.
import { readFileSync } from "node:fs";
import { BASE, UUID, check, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sleep, sql } from "./lib/browser.mjs";

const form = JSON.parse(readFileSync(new URL("../../docs/form-content.json", import.meta.url), "utf8"));
const A = form.partA.fields;
const B = form.partB.fields;
const field = (list, id) => list.flatMap((f) => [f, ...(f.fields ?? [])]).find((f) => f.id === id);
/** errorMessages from the JSON (decision 50); every empty text, number and textarea field: "This field cannot be empty." (decision 63). */
const E = form.errorMessages;
const yearRange = E.year_range.replace("{currentYear}", String(new Date().getFullYear()));

const page = await openBrowser({ port: 9334 });
const { evaluate, waitFor, path, bodyText, visible, clickButton, clickLabel, fill, activeId, shot, viewport, goto } = page;
const started = dbNow();
let draft = null;
const db = (cols) => sql(`select ${cols} from public.applications where id = '${draft}'`);
const errorOf = (id) => evaluate(`document.getElementById(${JSON.stringify(`${id}-error`)})?.innerText ?? null`);
const checked = (id) => evaluate(`document.getElementById(${JSON.stringify(id)})?.checked === true`);
const top = (id) => evaluate(`Math.round(document.getElementById(${JSON.stringify(id)}).getBoundingClientRect().top)`);
const RED = "rgb(180, 35, 24)"; // --color-error #B42318
const cardBorder = (inputId) =>
  evaluate(`getComputedStyle(document.getElementById(${JSON.stringify(inputId)}).closest("label")).borderTopColor`);
const next = async () => {
  await clickButton("Next");
  await sleep(400);
};

try {
  await viewport(1280, 1100);

  // --- Step 1 renders from form-content.json ------------------------------
  await goto(`${BASE}/apply/start`);
  check(await waitFor(async () => (await path()) === "/apply/step/1", "step 1"), "Start application opens step 1");
  draft = newestDraft(started);
  check(UUID.test(draft), "a new draft exists");
  await waitFor(async () => (await bodyText()).includes(form.partA.intro), "intro");
  const t1 = await bodyText();
  const labels = A.flatMap((f) => [f.label, f.helper, ...(f.fields ?? []).map((c) => c.label)]).filter(Boolean);
  const missing = labels.filter((l) => !t1.includes(l));
  check(missing.length === 0, `every Part A label and helper is shown verbatim${missing.length ? ` (missing: ${missing[0]})` : ""}`);
  check(t1.includes(form.partA.intro), "Part A intro shown");
  check(
    await evaluate(`document.getElementById('a_company_number').placeholder === ${JSON.stringify(field(A, "a_company_number").placeholder)}`),
    "company number placeholder from the JSON",
  );
  check(
    await evaluate(`['a_website','a_year_founded'].every(id => document.getElementById(id).placeholder === '')`),
    "no invented placeholders (the prototype's are not in the JSON)",
  );
  const sector = field(A, "a_sector");
  check(
    await evaluate(
      `JSON.stringify([...document.querySelectorAll('#a_sector option')].filter(o => o.value).map(o => [o.value, o.text])) === ${JSON.stringify(JSON.stringify(sector.options.map((o) => [o.value, o.label])))}`,
    ),
    "Sector: a drop-down with the JSON options (value codes, labels)",
  );
  check(await evaluate("document.getElementById('a_sector').value === ''"), "Sector starts with nothing chosen");

  const elig = field(A, "a_eligible");
  check(t1.includes(elig.heading), "eligibility heading shown");
  const rows = await evaluate(`[...document.querySelectorAll('table tbody tr')].map(r => [r.cells[0].innerText.trim(), r.cells[1].innerText.trim()])`);
  check(JSON.stringify(rows) === JSON.stringify(elig.eligibilityTable.map((r) => [r.test, r.standard])), "eligibility table rows exactly as in the JSON");
  check(
    await evaluate(`!!(document.querySelector('table').compareDocumentPosition(document.getElementById('a_eligible')) & Node.DOCUMENT_POSITION_FOLLOWING)`),
    "the table is above the confirm box",
  );
  check((await top("a_business_name")) === (await top("a_company_number")), "desktop: fields in pairs (screen 02)");
  check(!(await visible('[id$="-error"]')), "no errors before Next (PRD 5.3)");

  // Required questions (decision 52): "*" after the label, visual only; the control is aria-required.
  check((await evaluate("document.getElementById('required-note')?.innerText")) === form.config.requiredMarker.note, `step 1: "${form.config.requiredMarker.note}" at the top`);
  check(t1.includes("Phone number") && !/\bPhone\n/.test(t1), "Phone is now \"Phone number\" (form-content.json 0.5)");
  const marks = await evaluate(`(() => {
    const label = (id) => document.querySelector('label[for="' + id + '"]');
    const mark = (el) => el?.querySelector('[data-required-mark]');
    return {
      name: mark(label('a_business_name'))?.textContent, hidden: mark(label('a_business_name'))?.getAttribute('aria-hidden'),
      nameAria: document.getElementById('a_business_name').getAttribute('aria-required'),
      phoneAria: document.getElementById('a_contact_phone').getAttribute('aria-required'),
      sectorAria: document.getElementById('a_sector').getAttribute('aria-required'),
      eligible: !!mark(document.getElementById('a_eligible').closest('label')) && document.getElementById('a_eligible').getAttribute('aria-required') === 'true',
      nominated: !!mark(label('a_nominated_by')) || document.getElementById('a_nominated_by').hasAttribute('aria-required'),
    };
  })()`);
  check(marks.name === "\u00a0*" && marks.hidden === "true", "required: \"*\" after the label, hidden from screen readers");
  check(marks.nameAria === "true" && marks.phoneAria === "true" && marks.sectorAria === "true" && marks.eligible, "required: text boxes, drop-down and the confirm box are aria-required");
  check(!marks.nominated, "optional Nominated by: no marker, not aria-required");

  // --- Inline errors, focus on the first invalid field ----------------------
  await next();
  check((await path()) === "/apply/step/1", "Next with an empty step 1 stays on step 1");
  check((await errorOf("a_business_name")) === "This field cannot be empty.", "inline error under the field: \"This field cannot be empty.\" (errorMessages.required_text, decision 63)");
  check(
    (await Promise.all(["a_company_number", "a_website", "a_year_founded", "a_employees_fte", "a_turnover_last12", "a_description", "a_contact_email"].map(errorOf))).every((e) => e === E.required_text),
    "every empty text, number and textarea field on step 1 reads the same message, whatever its label",
  );
  check((await errorOf("a_sector")) === E.required_choice, `Sector not chosen: ${E.required_choice}`);
  check((await errorOf("a_contact_phone")) === E.required_text, "an empty Phone number: This field cannot be empty.");
  check((await errorOf("a_eligible")) === E.eligibility, `confirm box not ticked: ${E.eligibility}`);
  check((await errorOf("a_nominated_by")) === null, "optional Nominated by has no error");
  check(
    await evaluate(`document.getElementById('a_business_name').getAttribute('aria-invalid') === 'true' && document.getElementById('a_business_name').getAttribute('aria-describedby').includes('a_business_name-error')`),
    "invalid field: aria-invalid and described by its error",
  );
  check(!(await evaluate("!!document.querySelector('main [role=alert]')")), "no error summary at the top (inline only)");
  check((await activeId()) === "a_business_name", "focus on the first invalid field (Business name)");
  await shot("step1-errors");

  // Changing a field clears its own error at once; new errors only after Next.
  await fill("a_business_name", "Kestrel Test Ltd");
  check(
    (await errorOf("a_business_name")) === null &&
      (await evaluate("document.getElementById('a_business_name').getAttribute('aria-invalid')")) === null,
    "changing a field clears its error (message and aria-invalid) at once",
  );
  check((await errorOf("a_company_number")) === E.required_text, "fields not changed keep their errors");
  await fill("a_contact_email", "x");
  check((await errorOf("a_contact_email")) === null, "a new invalid value shows no error until Next");
  check(await waitFor(async () => (await cardBorder("a_eligible")) === RED, "eligible red"), "the confirm box has the red error border");

  await fill("a_business_name", "Kestrel Test Ltd");
  await fill("a_company_number", "01234567");
  await fill("a_website", "example.org");
  await fill("a_year_founded", "20x5");
  await next();
  check((await activeId()) === "a_year_founded", "focus moves to the first invalid field in page order (Year founded)");
  check((await errorOf("a_year_founded")) === yearRange, `Year founded: text is invalid: ${yearRange}`);
  await fill("a_year_founded", String(new Date().getFullYear() + 1));
  await next();
  check((await errorOf("a_year_founded")) === yearRange, "Year founded: after the current year is refused, with the year range");
  check(!(await bodyText()).includes("Not saved yet"), "an answer the database cannot hold never causes \"Not saved yet\"");

  // --- Employees soft warning ----------------------------------------------
  const warning = field(A, "a_employees_fte").softWarning.message;
  await fill("a_employees_fte", "3");
  check(await waitFor(async () => (await bodyText()).includes(warning), "warning"), `employees under 5: soft warning "${warning}"`);
  check(
    await evaluate(`document.getElementById('a_employees_fte').getAttribute('aria-describedby').includes('a_employees_fte-notice')`),
    "the warning is tied to the field (aria-describedby)",
  );
  await fill("a_employees_fte", "120");
  check(await waitFor(async () => !(await bodyText()).includes(warning), "warning gone"), "employees 5 to 250: no warning");
  await fill("a_employees_fte", "300");
  check(await waitFor(async () => (await bodyText()).includes(warning), "warning 300"), "employees over 250: soft warning");
  await shot("step1-soft-warning");

  // --- Word limit, email ---------------------------------------------------
  await fill("a_description", Array.from({ length: 51 }, (_, i) => `w${i}`).join(" "));
  check((await bodyText()).includes("51 / 50 words"), "live word counter: 51 / 50 words, typing not blocked");
  await fill("a_contact_email", "not-an-email");

  // Phone number (decision 51): digits, spaces and a leading + only, as typed or pasted.
  await fill("a_contact_phone", "+44 (0)20-7946 ext");
  check((await evaluate("document.getElementById('a_contact_phone').value")) === "+44 0207946 ", "Phone number: brackets, dashes and letters are dropped as typed or pasted (\"+44 0207946 \")");
  await fill("a_contact_phone", "44+1");
  check((await evaluate("document.getElementById('a_contact_phone').value")) === "441", "Phone number: a + is kept only at the start");
  await fill("a_contact_phone", "+");
  await next();
  check((await errorOf("a_description")) === E.word_limit.replace("{limit}", "50"), "over 50 words is an error on Next: Use 50 words or fewer.");
  check((await errorOf("a_contact_email")) === E.email, "email format checked: Enter a valid email address.");
  check((await errorOf("a_contact_phone")) === E.phone, `a phone number with no digit: ${E.phone}`);
  check((await errorOf("a_employees_fte")) === null, "the employees warning is not an error");

  // --- Valid step 1 → step 2; saved as value codes ---------------------------
  await fill("a_year_founded", "2015");
  await fill("a_sector", "digital_and_technology");
  await fill("a_turnover_last12", "1,250,000");
  await fill("a_turnover_prev12", "980000.50");
  await fill("a_description", "We make test equipment.");
  await fill("a_contact_name", "Test Person");
  await fill("a_contact_role", "Director");
  await fill("a_contact_email", "test@example.org");
  await fill("a_contact_phone", "01234 567890");
  await clickLabel(elig.label);
  check(await checked("a_eligible"), "the confirm box ticks");
  await next();
  check(await waitFor(async () => (await path()) === "/apply/step/2", "step 2"), "a valid step 1 (employees 300, warning only) moves to step 2");
  check(
    await waitFor(
      () =>
        db("a_sector || '|' || a_employees_fte || '|' || a_turnover_last12 || '|' || a_turnover_prev12 || '|' || a_year_founded || '|' || a_eligible") ===
        "digital_and_technology|300.00|1250000.00|980000.50|2015|true",
      "db step 1",
    ),
    "saved: sector code (not label), numbers as numbers, eligible = true",
  );

  // --- Step 2 ----------------------------------------------------------------
  await waitFor(async () => (await bodyText()).includes(form.partB.intro), "B intro");
  const t2 = await bodyText();
  const b1 = field(B, "b1_risks");
  check(t2.includes(`B1 ${b1.label}`) && t2.includes(`B2 ${field(B, "b2_mitigation").label}`), "question codes before the labels (B1, B2, B3)");
  check(b1.options.every((o) => t2.includes(o.label)), "B1 options from the JSON");
  check(!(await visible("#b3_change")), "B3 follow-up hidden until Yes");

  await clickLabel("Pay and progression");
  await clickLabel("Other");
  await clickLabel("None identified");
  check(
    (await checked("b1_risks-none_identified")) && !(await checked("b1_risks-pay_and_progression")) && !(await checked("b1_risks-other")),
    "ticking None identified clears the other ticks",
  );
  await clickLabel("Other");
  check((await checked("b1_risks-other")) && !(await checked("b1_risks-none_identified")), "ticking another option clears None identified");
  await clickLabel("Other");

  await next();
  check((await path()) === "/apply/step/2", "Next with an empty step 2 stays");
  check((await errorOf("b1_risks")) === E.required_multi, `B1: at least one tick: ${E.required_multi}`);
  check((await errorOf("b2_mitigation")) === E.required_text, "B2 required while risks are ticked or none chosen: This field cannot be empty.");
  check((await errorOf("b3_complaint")) === E.required_choice, "B3 required: Choose an answer.");
  check((await activeId()) === "b1_risks-pay_and_progression", "focus on the first option of the first invalid group");
  await shot("step2-errors");
  check(await waitFor(async () => (await cardBorder("b1_risks-pay_and_progression")) === RED, "b1 red"), "B1 option cards get the red error border (PRD 5.3)");
  check((await cardBorder("b1_risks-none_identified")) === RED && (await cardBorder("b3_complaint-yes")) === RED, "every card of each invalid group is red (B1, B3)");

  await clickLabel("Yes");
  check(await waitFor(() => visible("#b3_change"), "b3_change"), "B3 = Yes shows the follow-up");
  check((await bodyText()).includes(field(B, "b3_change").label), "follow-up label from the JSON");
  check(await waitFor(async () => (await errorOf("b3_complaint")) === null && (await cardBorder("b3_complaint-no")) !== RED, "b3 cleared"), "choosing a B3 answer clears its error and red border at once");
  check((await cardBorder("b1_risks-other")) === RED && (await errorOf("b1_risks")) === E.required_multi, "B1 keeps its error until B1 is changed");
  await clickLabel("None identified");
  check(await waitFor(async () => (await errorOf("b1_risks")) === null && (await cardBorder("b1_risks-other")) !== RED, "b1 cleared"), "ticking B1 clears its error and red border at once");
  check(
    (await errorOf("b2_mitigation")) === null,
    "B2's \"required\" error clears when B1 changes to only None identified (requiredUnless depends on B1)",
  );
  await next();
  check((await errorOf("b3_change")) === E.required_text, "B3 = Yes: the follow-up is required");
  await clickLabel("No");
  check(await waitFor(async () => !(await visible("#b3_change")), "hidden for switch"), "B3 = No hides the follow-up and its error");
  await clickLabel("Yes");
  check(await waitFor(() => visible("#b3_change"), "shown again"), "B3 = Yes shows the follow-up again");
  check((await errorOf("b3_change")) === null, "the follow-up's old error does not come back after B3 changes (showWhen depends on B3)");
  check((await errorOf("b2_mitigation")) === null, "B2 not required when only None identified is ticked [ASSUMPTION, PRD 6.2]");
  check(
    await evaluate("!document.querySelector('label[for=\"b2_mitigation\"] [data-required-mark]') && !document.getElementById('b2_mitigation').hasAttribute('aria-required')"),
    "B2's marker follows requiredUnless: none while only None identified is ticked",
  );
  check(
    await evaluate(`(() => {
      const legend = document.getElementById('b1_risks-legend');
      const hidden = [...legend.querySelectorAll('.sr-only')].map(e => e.textContent.trim());
      return !!legend.querySelector('[data-required-mark]') && hidden.length === 1 && hidden[0] === ${JSON.stringify(form.uiText.a11y.groupRequired)} &&
        [...document.querySelectorAll('#b1_risks input')].every(i => !i.hasAttribute('aria-required'));
    })()`),
    "B1 (tick all that apply): * after the question; \"required\" once as hidden text in the legend; tick boxes not marked required (decision 61)",
  );
  check(
    await evaluate("document.getElementById('b3_complaint').getAttribute('role') === 'radiogroup' && document.getElementById('b3_complaint').getAttribute('aria-required') === 'true'"),
    "B3 (one choice): a radiogroup with aria-required",
  );
  await fill("b3_change", "We changed our policy.");
  await clickLabel("No");
  check(await waitFor(async () => !(await visible("#b3_change")), "hidden"), "B3 = No hides the follow-up");
  await next();
  check(await waitFor(async () => (await path()) === "/apply/step/3/facts", "3/facts"), "a valid step 2 moves on to C1");
  check(
    await waitFor(() => db("b1_risks::text || '|' || b3_complaint || '|' || coalesce(b3_change, 'null')") === "{none_identified}|no|null", "db step 2"),
    "saved: B1 codes, B3 = no, the hidden follow-up stored as empty",
  );

  // --- Resume: saved answers come back -------------------------------------
  await goto(`${BASE}/apply/step/2`);
  check(await waitFor(() => checked("b1_risks-none_identified"), "restored"), "reload: step 2 answers restored");
  check(await checked("b3_complaint-no"), "reload: B3 = No restored");
  await goto(`${BASE}/apply/step/1`);
  check(
    await waitFor(() => evaluate("document.getElementById('a_turnover_last12').value === '1250000' && document.getElementById('a_sector').value === 'digital_and_technology'"), "restored 1"),
    "reload: step 1 answers restored",
  );
  check((await bodyText()).includes(warning), "reload: the employees warning shows for a saved value outside 5 to 250");
  check(await waitFor(async () => (await bodyText()).includes("Complete"), "complete"), "steps 1 and 2 show Complete in the side panel");
  await shot("step1-desktop");

  // --- Mobile ----------------------------------------------------------------
  await viewport(390, 844, true);
  await goto(`${BASE}/apply/step/1`);
  check((await top("a_business_name")) < (await top("a_company_number")), "mobile: fields stack in one column");
  await shot("step1-mobile");

  check(page.consoleErrors.length === 0, `no errors in the browser console${page.consoleErrors.length ? `: ${page.consoleErrors[0]}` : ""}`);
  check(page.dialogs.length === 0, `no unexpected browser dialogs${page.dialogs.length ? `: ${page.dialogs.join("; ")}` : ""}`);
} catch (e) {
  check(false, `script error: ${e.message}`);
} finally {
  deleteDraftsSince(started);
  await page.close();
}
finish();
