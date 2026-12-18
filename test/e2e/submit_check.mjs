// Browser check of Review and submit (PRD 4.3, 5.3, 5.8, 11.1): a full
// draft, a failed submit (one required declaration unticked), the fix, a
// successful submit and the confirmation page (the report itself:
// report_check.mjs). Against a
// running app and the LOCAL Supabase database. Prints PASS/FAIL lines and
// exits 1 on any failure. Harness and env vars: test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/submit_check.mjs
//
// Deletes the application it submitted. Never point it at a shared or
// production database.
import { BASE, FORM, UUID, VALID_A_AND_B_SQL, check, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sleep, sql, validFigures } from "./lib/browser.mjs";

const page = await openBrowser({ port: 9338 });
const { evaluate, waitFor, path, bodyText, clickButton, activeId, shot, viewport, goto } = page;
const started = dbNow();
let draft = null;
let owner = null;

const app = (cols) => sql(`select ${cols} from public.applications where id = '${draft}'`);
const card = (step) => `[data-review-step="${step}"]`;
const cardText = (step) => evaluate(`document.querySelector('${card(step)}')?.innerText ?? ''`);
const pill = async (step, label) => (await cardText(step)).includes(label);
const choose = (inputId) => evaluate(`document.getElementById(${JSON.stringify(inputId)}).closest('label').click()`);
const label = (fields, id, value) => fields.flatMap((f) => f.fields ?? [f]).find((f) => f.id === id).options.find((o) => o.value === value).label;

// C1 to C4 entered at 2, 2, 4, 4; C5 not entered, at 1 (decision 40: it counts).
// 2, 2, 4, 4, 1 is a tie: the lower, 2, wins.
const POSITIONS = { C1: 2, C2: 2, C3: 4, C4: 4 };
const C5_STAND = 1;

try {
  await viewport(1280, 1100);
  await goto(`${BASE}/apply/start`);
  await waitFor(async () => (await path()) === "/apply/step/1", "step 1");
  draft = newestDraft(started);
  check(UUID.test(draft), "a new draft exists");
  owner = app("owner_id");

  // --- A full draft, one required declaration unticked -----------------------
  sql(`update public.applications set ${VALID_A_AND_B_SQL}, d_anything_else = 'We also run a returners programme.',
       decl_1 = true, decl_2 = true, decl_3 = false, decl_4 = true, decl_5 = true where id = '${draft}'`);
  for (const c of FORM.categories) {
    if (!(c.code in POSITIONS)) {
      sql(`insert into public.application_categories (application_id, category, entered, where_you_stand) values ('${draft}', '${c.code}', false, ${C5_STAND})`);
      continue;
    }
    const applies = c.subSteps.find((s) => s.key === "applies").fields[0].options.find((o) => !o.exclusive).value;
    sql(`insert into public.application_categories (application_id, category, entered, figures, applies, where_you_stand,
           star_situation, star_task, star_action, star_result)
         values ('${draft}', '${c.code}', true, '${JSON.stringify(validFigures(c.code))}', '{${applies}}', ${POSITIONS[c.code]},
           'Situation for ${c.code}.', 'Task for ${c.code}.', 'Action for ${c.code}.', 'Result for ${c.code}.')`);
    sql(`insert into public.evidence_items (application_id, category, kind, url) values ('${draft}', '${c.code}', 'link', 'https://example.org/${c.code}')`);
  }
  sql(`insert into public.application_cpp (application_id, e1_join_cpp, e2_seek_capital, e3_amount) values ('${draft}', 'yes', 'yes', '200k_to_2m')`);

  // --- Review ----------------------------------------------------------------
  await goto(`${BASE}/apply/review`);
  await waitFor(async () => (await bodyText()).includes("categories entered"), "review");
  const t = await bodyText();
  check(t.includes("Step 11 of 11") && t.includes("Check your answers. You cannot change them after you submit."), "Review: counter and the PRD copy");
  check((await evaluate("document.getElementById('categories-entered').innerText")) === "4 of 5 categories entered", "header: 4 of 5 categories entered");
  check((await evaluate("document.getElementById('sections-ready').innerText")) === "9 of 10 sections ready", "header: 9 of 10 sections ready (declarations not)");
  check((await evaluate("document.querySelectorAll('[data-review-step]').length")) === 10, "one card per section: A, B, C1 to C5, D, E, Declarations");
  check(
    (await pill(1, "Complete")) && (await pill(3, "Complete")) && (await pill(7, "Not entered")) && (await pill(8, "Complete")) && (await pill(10, "Needs attention")),
    "status pills: Complete, Not entered (C5), Needs attention (declarations)",
  );
  check(!(await evaluate("document.getElementById('submit-alert').innerText.trim()")), "no alert before a submit");

  const a = await cardText(1);
  check(
    a.includes("Part A") && a.includes("Business information") && a.includes("Business name") && a.includes("Test Business Ltd") &&
      a.includes(label(FORM.partA.fields, "a_sector", "other")) && a.includes("Employees now (FTE)") && a.includes("Test Person, Director"),
    "Part A summary: business name, sector label, employees, main contact (design labels)",
  );
  const b = await cardText(2);
  check(b.includes("B1. Risk areas") && b.includes(label(FORM.partB.fields, "b1_risks", "none_identified")) && b.includes("B3. Complaint or claim in last three years"), "Part B summary: risk labels and B3");
  const c1 = FORM.categories[0];
  const stand2 = c1.subSteps.find((s) => s.key === "stand").fields[0].options.find((o) => o.value === 2).label;
  const c1Text = await cardText(3);
  check(c1Text.includes(`Statement 2: ${stand2}`), "C1 summary: Where you stand as \"Statement 2: …\" (statement text, no spectrum label)");
  check(c1Text.includes("S 3 · T 3 · A 3 · R 3") && c1Text.includes("1 item"), "C1 summary: story word counts and 1 item of evidence");
  check(!/Gender (Negative|Aware|Proactive|Strategic)/.test(await bodyText()), "no spectrum labels on Review");
  const c5 = FORM.categories[4];
  const c5Stand = c5.subSteps.find((x) => x.key === "stand").fields[0].options.find((o) => o.value === C5_STAND).label;
  const c5Text = await cardText(7);
  check(c5Text.includes(`Statement ${C5_STAND}: ${c5Stand}`) && !c5Text.includes("1 item") && !/S \d/.test(c5Text), "a category not entered shows its Where you stand answer only (decision 40)");
  check((await cardText(8)).includes(FORM.partD.fields[0].label) && (await cardText(8)).includes("We also run a returners programme."), "Part D: the JSON question and the answer");
  const e = await cardText(9);
  check(e.includes("E1 Do you want to join") && e.includes("E3 If yes, how much?") && e.includes("£200,000 to £2 million"), "Part E: JSON questions with the chosen labels");
  check(
    (await evaluate("document.querySelectorAll('[data-review-step=\"10\"] input[type=checkbox]').length")) === 7 &&
      !(await evaluate("document.getElementById('review-decl_3').checked")) && (await evaluate("document.getElementById('review-decl_1').checked")),
    "Declarations: all seven statements, decl_3 shown unticked",
  );
  check(
    (await evaluate(`[...document.querySelectorAll('${card(1)} a')].find(x => x.innerText.trim() === 'Edit')?.getAttribute('href')`)) === "/apply/step/1",
    "each card has Edit, linking to its step",
  );
  await shot("review-before");

  // --- A failed submit ---------------------------------------------------------
  await clickButton("Submit application");
  check(
    await waitFor(async () => (await evaluate("document.getElementById('submit-alert').innerText.trim()")) === "Some sections need attention. Edit the sections marked in red, then submit again.", "alert"),
    "failed submit: the single-line alert (PRD 5.3)",
  );
  check((await path()) === "/apply/review", "stays on Review");
  check(await waitFor(async () => (await activeId()) === "" && (await evaluate("document.activeElement?.closest('#submit-alert') !== null")), "focus alert", 3000), "focus moves to the alert");
  check(app("status || '|' || (10 = any(attention_steps))::text || '|' || coalesce(declared_at::text, 'null')") === "draft|true|null", "still a draft; step 10 recorded as Needs attention; no declaration time");
  check(
    await waitFor(() => evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a[href="/apply/step/10"]')][0]?.innerText.includes('Needs attention')`), "panel"),
    "side panel: step 10 Needs attention",
  );
  check(
    (await evaluate(`getComputedStyle(document.querySelector('${card(10)}')).borderTopColor`)) === "rgb(180, 35, 24)",
    "the declarations card is marked in red",
  );
  await shot("review-failed");

  // --- Fix it through Edit -------------------------------------------------------
  await evaluate(`[...document.querySelectorAll('${card(10)} a')].find(x => x.innerText.trim() === 'Edit').click()`);
  check(await waitFor(async () => (await path()) === "/apply/step/10", "step 10"), "Edit opens the declarations");
  await choose("decl_3");
  await clickButton("Next");
  check(await waitFor(async () => (await path()) === "/apply/review", "back to review"), "Next returns to Review");
  check(
    await waitFor(async () => (await evaluate("document.getElementById('sections-ready')?.innerText")) === "10 of 10 sections ready", "10 of 10"),
    "10 of 10 sections ready",
  );
  check(!(await evaluate("document.getElementById('submit-alert').innerText.trim()")), "the alert is gone after Edit and back");

  // --- Submit ---------------------------------------------------------------------
  await clickButton("Submit application");
  check(await waitFor(async () => (await path()) === "/apply/submitted", "submitted"), "a valid submit opens the confirmation page");
  check(
    await waitFor(async () => (await evaluate("document.querySelector('#confirmation h1')?.innerText")) === "Application submitted", "heading"),
    "heading: Application submitted",
  );
  const conf = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ''`);
  check((await conf("#thank-you")).includes("Test Business Ltd"), "shows the returned answers: the business name");
  check((await conf("#report-headline")).endsWith("Gender Aware."), "returned spectrum: 2, 2, 4, 4 and C5 (not entered) 1 give overall Gender Aware (ties to the lower)");
  check(
    JSON.stringify(await evaluate("[...document.querySelectorAll('#report [data-badge]')].map(b => b.closest('[data-category]').dataset.category)")) === JSON.stringify(["C3", "C4"]) &&
      (await conf("#report [data-category=\"C5\"] [data-level-label]")) === "Gender Negative",
    "highest 4: C3 and C4 badged; C5, not entered, shows its own level (Gender Negative)",
  );
  check(
    !(await evaluate("!!document.querySelector('#confirmation [data-review-step], #answers-title, #submitted-categories')")),
    "the answers and categories entered are not repeated on the confirmation page (decision 57)",
  );
  check(app("status || '|' || coalesce(owner_id::text, 'null') || '|' || spectrum_overall || '|' || spectrum_highest || '|' || (declared_at is not null)") === "submitted|null|2|4|true",
    "database: submitted, detached, spectrum 2 and 4 stored, declared_at set");
  check(sql(`select count(*) from auth.users where id = '${owner}'`) === "0", "the anonymous user is deleted");
  check(
    (await evaluate("fetch('/apply/submitted').then(r => r.headers.get('cache-control'))")) === "no-store" &&
      (await evaluate("fetch('/apply/submitted').then(r => r.headers.get('x-robots-tag'))"))?.includes("noindex"),
    "confirmation page: Cache-Control no-store, noindex",
  );
  await shot("submitted");

  // --- It cannot be reopened -------------------------------------------------------
  await page.send("Page.reload");
  await sleep(1500);
  check(
    await waitFor(async () => (await evaluate("document.querySelector('#confirmation h1')?.innerText")) === "Application submitted", "gone") &&
      (await evaluate("document.getElementById('confirmation-gone')?.innerText.trim()")) === FORM.uiText.confirmation.reopened &&
      !(await evaluate("!!document.getElementById('report') || !!document.getElementById('thank-you')")) &&
      !(await bodyText()).includes("[TBC"),
    `reloading the confirmation page shows "${FORM.uiText.confirmation.reopened}" and nothing from the application (decision 66)`,
  );
  check(!(await bodyText()).includes("Test Business Ltd"), "no answers after a reload");
  await page.send("Page.navigate", { url: `${BASE}/apply/step/1` });
  check(await waitFor(async () => (await path()) === "/apply", "landing"), "the form is closed: step 1 sends the browser to the landing page");

  check(page.consoleErrors.length === 0, `no errors in the browser console${page.consoleErrors.length ? `: ${page.consoleErrors[0]}` : ""}`);
  check(page.dialogs.length === 0, `no unexpected browser dialogs${page.dialogs.length ? `: ${page.dialogs.join("; ")}` : ""}`);
} catch (err) {
  check(false, `script error: ${err.message}`);
} finally {
  deleteDraftsSince(started);
  if (draft) sql(`delete from public.applications where id = '${draft}'`);
  if (owner) sql(`delete from auth.users where id = '${owner}'`);
  await page.close();
}
finish();
