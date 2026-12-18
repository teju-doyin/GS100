// Browser check of steps 8 to 10: Part D (anything else), Part E (Capital
// Pathways Programme, stored in application_cpp) and the declarations (PRD
// 6.9 to 6.11), all from docs/form-content.json. Against a running app and
// the LOCAL Supabase database. Prints PASS/FAIL lines and exits 1 on any
// failure. Harness and env vars: test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/steps_8_10_check.mjs
//
// Deletes the drafts and users it created. Never point it at a shared or
// production database.
import { BASE, FORM, UUID, check, checkNoLeaks, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sleep, sql } from "./lib/browser.mjs";

/** errorMessages from the JSON (decision 50). */
const M = FORM.errorMessages;
const RED = "rgb(180, 35, 24)";
const D = FORM.partD;
const E = FORM.partE;
const DECL = FORM.declarations;
const field = (part, id) => part.fields.find((f) => f.id === id);

const page = await openBrowser({ port: 9337 });
const { evaluate, waitFor, path, bodyText, visible, clickButton, fill, activeId, shot, viewport, goto } = page;
const started = dbNow();
let draft = null;

const app = (cols) => sql(`select ${cols} from public.applications where id = '${draft}'`);
const cpp = (cols) => sql(`select ${cols} from public.application_cpp where application_id = '${draft}'`);
const errorOf = (id) => evaluate(`document.getElementById(${JSON.stringify(`${id}-error`)})?.innerText ?? null`);
const checked = (id) => evaluate(`document.getElementById(${JSON.stringify(id)})?.checked === true`);
/** Click the option card (label) of an input, by the input's id. */
const choose = (inputId) => evaluate(`document.getElementById(${JSON.stringify(inputId)}).closest('label').click()`);
const panel = (step, status) =>
  waitFor(
    () => evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a[href="/apply/step/${step}"]')][0]?.innerText.includes(${JSON.stringify(status)})`),
    `step ${step} ${status}`,
  );
const next = async () => {
  await clickButton("Next");
  await sleep(400);
};

try {
  await viewport(1280, 1100);
  await goto(`${BASE}/apply/start`);
  await waitFor(async () => (await path()) === "/apply/step/1", "step 1");
  draft = newestDraft(started);
  check(UUID.test(draft), "a new draft exists");

  // --- Step 8, Part D: Anything else (optional) --------------------------------
  await goto(`${BASE}/apply/step/8`);
  const d = field(D, "d_anything_else");
  await waitFor(async () => (await bodyText()).includes(d.label), "part D");
  const t8 = await bodyText();
  check(t8.includes("Step 8 of 11") && t8.toUpperCase().includes("PART D · OPTIONAL") && t8.includes(D.title), "step 8: counter, Part D · optional eyebrow, title from the JSON");
  check(t8.includes(d.label) && t8.includes(d.helper), "the question and its helper from the JSON");
  check(t8.includes(`0 / ${d.wordLimit} words`), `word counter out of ${d.wordLimit}`);
  await fill("d_anything_else", Array.from({ length: d.wordLimit + 1 }, (_, i) => `w${i}`).join(" "));
  check((await bodyText()).includes(`${d.wordLimit + 1} / ${d.wordLimit} words`), "typing over the limit is not blocked");
  await next();
  check((await path()) === "/apply/step/8", "over the word limit: Next stays");
  check((await errorOf("d_anything_else")) === M.word_limit.replace("{limit}", String(d.wordLimit)), `word limit error inline: Use ${d.wordLimit} words or fewer.`);
  check((await activeId()) === "d_anything_else", "focus on the answer");
  await fill("d_anything_else", "");
  await next();
  check(await waitFor(async () => (await path()) === "/apply/step/9", "9"), "left blank, the optional Part D moves on to step 9");
  check(app("coalesce(d_anything_else, '') = ''") === "t", "saved: nothing");
  await goto(`${BASE}/apply/step/8`);
  await fill("d_anything_else", "We also run a returners programme.");
  await next();
  check(await waitFor(async () => (await path()) === "/apply/step/9", "9 again"), "an answer within the limit moves on");
  check(await waitFor(() => app("d_anything_else") === "We also run a returners programme.", "db d"), "saved on the application");
  check(await panel(8, "Complete"), "side panel: step 8 Complete");

  // --- Step 9, Part E: Capital Pathways Programme (optional, restricted) -------
  const t9 = await bodyText();
  check(t9.toUpperCase().includes("PART E · OPTIONAL") && t9.includes(E.title) && t9.includes(E.intro), "step 9: eyebrow, title and intro from the JSON");
  check(
    (await evaluate("document.querySelector('[role=\"note\"]')?.innerText.trim()")) === E.info,
    "the info box (role note) shows the JSON text: no effect on your listing",
  );
  check(
    (await evaluate("getComputedStyle(document.querySelector('[role=\"note\"]')).backgroundColor")) === "rgb(232, 239, 244)",
    "info box in WHITE_SOFT #E8EFF4 (PRD 10.1)",
  );
  for (const id of ["e1_join_cpp", "e2_seek_capital"]) {
    const f = field(E, id);
    check(t9.includes(`${f.code} ${f.label}`) && f.options.every((o) => t9.includes(o.label)), `${f.code}: question and options from the JSON`);
  }
  const e3 = field(E, "e3_amount");
  check(!t9.includes(e3.label), "E3 hidden until E2 = Yes");
  check(!(await evaluate("!!document.getElementById('required-note')")) && !(await evaluate("!!document.querySelector('main [data-required-mark]')")), "Part E is optional: no required note, no markers");
  await choose("e2_seek_capital-yes");
  check(await waitFor(async () => (await bodyText()).includes(`${e3.code} ${e3.label}`), "E3 shown"), "E2 = Yes shows E3");
  const t9b = await bodyText();
  check(t9b.includes(e3.helper) && e3.options.every((o) => t9b.includes(o.label)), "E3 helper and options from the JSON");
  await choose("e1_join_cpp-yes");
  await choose("e3_amount-200k_to_2m");
  await checkNoLeaks(page, "step 9");
  await shot("step9-part-e");
  await next();
  check(await waitFor(async () => (await path()) === "/apply/step/10", "10"), "Part E moves on to step 10");
  check(await waitFor(() => cpp("e1_join_cpp || '|' || e2_seek_capital || '|' || e3_amount") === "yes|yes|200k_to_2m", "db cpp"), "saved in application_cpp as option codes");
  check(
    sql("select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'applications' and column_name like 'e_\\_%'") === "0",
    "no Part E column on applications (its own table, PRD 6.10)",
  );

  await goto(`${BASE}/apply/step/9`);
  check((await checked("e1_join_cpp-yes")) && (await checked("e3_amount-200k_to_2m")), "a resumed draft shows the Part E answers");

  // No Clear answer (decision 55): an answer is changed by choosing another option.
  check(
    !(await evaluate("!!document.querySelector('[id$=\"-clear\"]')")) && !(await bodyText()).includes("Clear answer"),
    "Part E has no Clear answer link (decision 55)",
  );
  await choose("e1_join_cpp-no");
  check(await waitFor(async () => (await checked("e1_join_cpp-no")) && !(await checked("e1_join_cpp-yes")), "e1 no"), "E1 can be switched to the other option");
  await choose("e2_seek_capital-not_sure");
  check(await waitFor(async () => !(await visible("#e3_amount")), "E3 hidden"), "E2 = Not sure hides E3 again");
  await next();
  check(
    await waitFor(() => cpp("e1_join_cpp || '|' || e2_seek_capital || '|' || coalesce(e3_amount, 'null')") === "no|not_sure|null", "db e3 null"),
    "saved: E1 switched to No; E3 cleared because E2 is not Yes",
  );

  // --- Step 10, Declarations and consent --------------------------------------
  await goto(`${BASE}/apply/step/10`);
  await waitFor(async () => (await bodyText()).includes(DECL.required.label), "declarations");
  const t10 = await bodyText();
  check(t10.includes(DECL.title), "step 10: title from the JSON");
  check(
    (await evaluate("JSON.stringify([...document.querySelectorAll('main fieldset > legend')].map(l => l.innerText.trim()))")) ===
      JSON.stringify([DECL.required.label, DECL.optional.label]),
    "two groups: \"Tick each statement to submit.\" and \"Optional.\" (JSON labels)",
  );
  const all = [...DECL.required.items, ...DECL.optional.items];
  check(all.every((i) => t10.includes(i.label)), "all seven statements, worded as in the JSON");
  check(
    (await evaluate("document.querySelectorAll('#declarations-required input[type=checkbox]').length")) === 5 &&
      (await evaluate("document.querySelectorAll('#declarations-optional input[type=checkbox]').length")) === 2,
    "five required and two optional tick boxes",
  );
  const decl5 = DECL.required.items.find((i) => i.id === "decl_5");
  check(
    (await evaluate("document.getElementById('decl_5').closest('label').innerText.replace(/\\u00a0\\*$/, '').trim()")) === decl5.label &&
      !(await evaluate("!!document.getElementById('decl_5-links')")) &&
      !(await evaluate("document.getElementById('decl_5').hasAttribute('aria-describedby')")),
    "decl_5: the statement only, with no placeholder (decision 59)",
  );
  check(
    (await evaluate("[...document.querySelectorAll('#declarations-required input')].every(i => i.getAttribute('aria-required') === 'true' && i.closest('label').querySelector('[data-required-mark]'))")) &&
      (await evaluate("[...document.querySelectorAll('#declarations-optional input')].every(i => !i.hasAttribute('aria-required') && !i.closest('label').querySelector('[data-required-mark]'))")),
    "required statements: marker and aria-required; the optional two: neither",
  );
  check((await evaluate("document.getElementById('required-note')?.innerText")) === FORM.config.requiredMarker.note, "step 10: the required note at the top");
  check((await evaluate("document.querySelectorAll('main fieldset a').length")) === 0, "no invented links or URLs");

  await next();
  check((await path()) === "/apply/step/10", "Next with nothing ticked stays");
  const errs = await Promise.all(all.map((i) => errorOf(i.id)));
  check(
    errs.slice(0, 5).every((e) => e === M.declaration) && errs.slice(5).every((e) => e === null),
    "each unticked required statement shows must_be_true; the optional two show nothing",
  );
  check((await activeId()) === "decl_1", "focus on the first unticked statement");
  check(
    (await evaluate("getComputedStyle(document.getElementById('decl_1').closest('label')).borderTopColor")) === RED,
    "an unticked required statement gets the red border",
  );
  check(await panel(10, "Needs attention"), "side panel: step 10 Needs attention");
  await shot("step10-errors");

  await choose("decl_1");
  check((await errorOf("decl_1")) === null && (await errorOf("decl_2")) === M.declaration, "ticking a statement clears only its own error");
  for (const id of ["decl_2", "decl_3", "decl_4", "decl_5"]) await choose(id);
  await next();
  check(await waitFor(async () => (await path()) === "/apply/review", "review"), "all five ticked: moves on to Review and submit");
  check(
    await waitFor(() => app("decl_1 and decl_2 and decl_3 and decl_4 and decl_5 and not decl_case_study and not decl_updates") === "t", "db decl"),
    "saved: the five required true, the two optional false",
  );
  check(app("declared_at is null") === "t", "no declaration time yet (set by the submit function)");
  check(await panel(10, "Complete"), "side panel: step 10 Complete");

  await goto(`${BASE}/apply/step/10`);
  check(await checked("decl_5"), "a resumed draft shows the ticks");
  await choose("decl_updates");
  await clickButton("Back");
  check(await waitFor(() => app("decl_updates") === "t", "db updates"), "an optional tick is saved (Back saves too)");

  // Mobile
  await viewport(390, 844, true);
  await goto(`${BASE}/apply/step/9`);
  check(await visible('[role="note"]'), "mobile: the Part E info box shows");
  await shot("step9-mobile");
  await goto(`${BASE}/apply/step/10`);
  await shot("step10-mobile");

  check(page.consoleErrors.length === 0, `no errors in the browser console${page.consoleErrors.length ? `: ${page.consoleErrors[0]}` : ""}`);
  check(page.dialogs.length === 0, `no unexpected browser dialogs${page.dialogs.length ? `: ${page.dialogs.join("; ")}` : ""}`);
} catch (e) {
  check(false, `script error: ${e.message}`);
} finally {
  deleteDraftsSince(started);
  await page.close();
}
finish();
