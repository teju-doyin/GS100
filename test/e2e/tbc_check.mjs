// Browser check of decision 58: applicant-facing pages never show [TBC]
// text. Fails if "[TBC" appears anywhere on the landing page, Start
// application, every step and sub-step (desktop, and the mobile step list),
// Review, or the confirmation page outside the Gender Spectrum report (the
// only exception while its text is written). Looks at the page text,
// including closed dialogs, the page title, meta tags and the text
// attributes screen readers and browsers show (title, alt, aria-label,
// placeholder, value).
//
// Against a running app and the LOCAL Supabase database. Prints PASS/FAIL
// lines and exits 1 on any failure. Harness and env vars:
// test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/tbc_check.mjs
//
// Deletes the application it submitted. Never point it at a shared or
// production database.
import { BASE, FORM, UUID, VALID_A_AND_B_SQL, check, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sql, validFigures } from "./lib/browser.mjs";

const page = await openBrowser({ port: 9341 });
const { evaluate, waitFor, path, bodyText, clickButton, viewport, goto, shot } = page;
const started = dbNow();
let draft = null;

/** Every "[TBC" on the page, with a little context; the report is left out when `report` is false. */
const findTbc = (withReport = true) =>
  evaluate(`(() => {
    const root = document.documentElement.cloneNode(true);
    root.querySelectorAll('script, style, noscript, template${withReport ? "" : ", #report"}').forEach(e => e.remove());
    const attrs = ['title', 'alt', 'aria-label', 'aria-description', 'placeholder', 'value', 'content'];
    const texts = [document.title, root.querySelector('body')?.textContent ?? ''];
    for (const el of root.querySelectorAll('*')) for (const a of attrs) { const v = el.getAttribute(a); if (v) texts.push(v); }
    return texts.filter(t => t.includes('[TBC')).map(t => { const i = t.indexOf('[TBC'); return t.slice(Math.max(0, i - 40), i + 50).replace(/\\s+/g, ' '); });
  })()`);

async function noTbc(where, withReport = true) {
  const found = await findTbc(withReport);
  check(found.length === 0, `${where}: no [TBC] text${found.length ? `; found: ${found.join(" | ")}` : ""}`);
}

const ready = (text) => waitFor(async () => (await bodyText()).includes(text), text, 15000);

try {
  await viewport(1280, 900);

  // --- Landing page and Start application --------------------------------------
  await goto(`${BASE}/apply`);
  await ready("Start application");
  await noTbc("landing page /apply (text, title and meta tags)");
  check(!(await bodyText()).includes("Summit, London"), "landing: the Summit row is left out of Key dates while its date is not set");

  await goto(`${BASE}/apply/start`);
  await waitFor(async () => (await path()) === "/apply/step/1", "step 1", 20000);
  draft = newestDraft(started);
  check(UUID.test(draft), "Start application opened a new draft");

  // A full draft: C1 to C4 entered, C5 not entered (Where you stand answered).
  sql(`update public.applications set ${VALID_A_AND_B_SQL}, d_anything_else = 'Nothing else.',
       decl_1 = true, decl_2 = true, decl_3 = true, decl_4 = true, decl_5 = true where id = '${draft}'`);
  for (const c of FORM.categories) {
    if (c.code === "C5") {
      sql(`insert into public.application_categories (application_id, category, entered, where_you_stand) values ('${draft}', 'C5', false, 2)`);
      continue;
    }
    const applies = c.subSteps.find((s) => s.key === "applies").fields[0].options.find((o) => !o.exclusive).value;
    sql(`insert into public.application_categories (application_id, category, entered, figures, applies, where_you_stand,
           star_situation, star_task, star_action, star_result)
         values ('${draft}', '${c.code}', true, '${JSON.stringify(validFigures(c.code))}', '{${applies}}', 3,
           'Situation.', 'Task.', 'Action.', 'Result.')`);
    sql(`insert into public.evidence_items (application_id, category, kind, url) values ('${draft}', '${c.code}', 'link', 'https://example.org/${c.code}')`);
  }
  sql(`insert into public.application_cpp (application_id, e1_join_cpp, e2_seek_capital, e3_amount) values ('${draft}', 'yes', 'yes', '200k_to_2m')`);

  // --- Every step and sub-step -------------------------------------------------
  const pages = [];
  for (const [i, s] of FORM.steps.entries()) {
    const n = i + 1;
    const category = FORM.categories.find((c) => c.code === s.key);
    if (s.key === "review") pages.push("/apply/review");
    else if (category && category.code !== "C5") for (const sub of category.subSteps) pages.push(`/apply/step/${n}/${sub.key}`);
    else pages.push(`/apply/step/${n}`);
  }
  for (const p of pages) {
    await goto(`${BASE}${p}`);
    await waitFor(async () => (await path()) === p && (await evaluate("!!document.querySelector('main h1')")), p, 15000);
    await noTbc(p);
  }
  check(!(await bodyText()).includes("Need help?"), "Need help? is left out while the contact email is not set");

  // Save and continue later, open (its text is in the page closed too).
  await goto(`${BASE}/apply/step/1`);
  await ready("Save and continue later");
  await clickButton("Save and continue later");
  await waitFor(() => evaluate("document.querySelector('dialog[open]') !== null"), "saved dialog", 10000);
  await noTbc("Save and continue later dialog");
  await evaluate("document.querySelector('dialog[open]')?.close()");

  // Mobile and tablet: the top bar and the step list.
  await viewport(390, 844);
  await goto(`${BASE}/apply/step/3/facts`);
  await ready("All steps");
  await clickButton("All steps");
  await waitFor(() => evaluate("document.getElementById('mobile-steps-dialog')?.open === true"), "mobile steps", 5000);
  await noTbc("mobile: top bar and step list");
  await viewport(1280, 900);

  // --- Submit and the confirmation page ---------------------------------------
  await goto(`${BASE}/apply/review`);
  await ready("categories entered");
  await clickButton("Submit application");
  check(await waitFor(async () => (await path()) === "/apply/submitted", "submitted", 30000), "submitted: the confirmation page opens");
  await waitFor(() => evaluate("!!document.getElementById('report')"), "report", 15000);
  await shot("tbc-confirmation");
  await noTbc("confirmation page outside the report", false);
  const inReport = await findTbc(true);
  console.log(`NOTE  the report shows ${inReport.length} [TBC] text(s): allowed while its text is written (decision 58)`);
} catch (e) {
  check(false, `no error: ${e.message}`);
} finally {
  deleteDraftsSince(started);
  if (draft) sql(`delete from public.applications where id = '${draft}'`);
}
finish();
