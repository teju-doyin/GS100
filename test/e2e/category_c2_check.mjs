// Browser check of category C2, Leadership (step 4) end to end: PRD 5.1,
// 5.2, 5.5, 5.6, 6.3, 6.5, 8, against a running app and the LOCAL Supabase
// stack (database and Storage). Prints PASS/FAIL lines and exits 1 on any
// failure. Harness and env vars: test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/category_c2_check.mjs
//
// It uploads small test PDFs to the local "evidence" bucket and deletes the
// drafts and users it created (their evidence rows go with them; the files
// are queued for the daily purge). Never point it at a shared or production
// database.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BASE, UUID, check, checkNoLeaks, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sleep, sql } from "./lib/browser.mjs";

const form = JSON.parse(readFileSync(new URL("../../docs/form-content.json", import.meta.url), "utf8"));
const C2 = form.categories.find((c) => c.code === "C2");
const sub = (key) => C2.subSteps.find((s) => s.key === key);
/** errorMessages from the JSON (decision 50). */
const M = form.errorMessages;
const RED = "rgb(180, 35, 24)";
const STEP = 4;

// Test files: two small real PDFs, a text file, a text file named .pdf, and a PDF over 10 MB.
const dir = mkdtempSync(join(tmpdir(), "gs100-pdf-"));
const pdf = (name, extra = "") => {
  const p = join(dir, name);
  writeFileSync(p, `%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n${extra}%%EOF\n`);
  return p;
};
const policy = pdf("Promotion_criteria.pdf");
const minutes = pdf("Board_minutes.pdf");
const notes = join(dir, "notes.txt");
writeFileSync(notes, "plain text");
const fake = join(dir, "renamed.pdf");
writeFileSync(fake, "this is not a pdf");
const huge = pdf("Huge_report.pdf", "x".repeat(10.5 * 1024 * 1024));

const page = await openBrowser({ port: 9335 });
const { evaluate, waitFor, path, bodyText, visible, clickButton, clickLabel, fill, activeId, shot, viewport, goto, setFiles } = page;
const started = dbNow();
let draft = null;
const cat = (cols) => sql(`select ${cols} from public.application_categories where application_id = '${draft}' and category = 'C2'`);
const evidenceCount = () => sql(`select count(*) from public.evidence_items where application_id = '${draft}' and category = 'C2'`);
const errorOf = (id) => evaluate(`document.getElementById(${JSON.stringify(`${id}-error`)})?.innerText ?? null`);
const checked = (id) => evaluate(`document.getElementById(${JSON.stringify(id)})?.checked === true`);
const segment = (k) => evaluate(`document.querySelector('[data-segment="${k}"]')?.className ?? ''`);
const cardBorder = (inputId) =>
  evaluate(`getComputedStyle(document.getElementById(${JSON.stringify(inputId)}).closest("label")).borderTopColor`);
const next = async () => {
  await clickButton("Next");
  await sleep(400);
};
const cell = (code, col) => `figures.${code}.${col}`;
const attention = () => sql(`select ${STEP} = any(attention_steps) from public.applications where id = '${draft}'`) === "t";
const panelStatus = (status) =>
  waitFor(
    () => evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a[href="/apply/step/${STEP}"]')][0]?.innerText.includes(${JSON.stringify(status)})`),
    status,
  );

try {
  await viewport(1280, 1100);
  await goto(`${BASE}/apply/start`);
  await waitFor(async () => (await path()) === "/apply/step/1", "step 1");
  draft = newestDraft(started);
  check(UUID.test(draft), "a new draft exists");

  // --- Entry switch and facts and figures ----------------------------------
  await goto(`${BASE}/apply/step/${STEP}`);
  await waitFor(async () => (await bodyText()).includes(C2.entry.label), "entry");
  const t = await bodyText();
  check(t.includes(C2.entry.label) && t.includes(C2.entry.helper), "\"Are you entering this category?\" with its helper, from the JSON");
  check(await checked("c2_entered-yes"), "the switch defaults to Yes, enter it (PRD 5.2)");
  check(C2.entry.yesLabel === "Yes, enter it" && C2.entry.noLabel === "No, don't enter it" && t.includes(C2.entry.yesLabel) && t.includes(C2.entry.noLabel), "switch options from the JSON: Yes, enter it / No, don't enter it");
  check(await evaluate("document.querySelectorAll('[data-segment]').length === 5"), "five-segment sub-step progress");
  check(!(await segment("facts")).includes("bg-gold"), "no segment is gold before anything is complete");
  const facts = sub("facts");
  check(t.includes(facts.helper), "facts helper from the JSON");
  check(
    await evaluate(`JSON.stringify([...document.querySelectorAll('thead th')].map(th => th.innerText.trim().toLowerCase())) === ${JSON.stringify(JSON.stringify(facts.columns.map((c) => c.label.toLowerCase())))}`),
    "two columns: 36 months ago / Now (JSON labels)",
  );
  check(facts.fields.every((r) => t.includes(r.label) && t.includes(r.code)), "every C2 figure row with its code");
  check(
    await evaluate(`(() => { const i = document.getElementById(${JSON.stringify(cell("C2.1", "now"))}); return i.getAttribute('aria-labelledby').split(' ').map(id => { const c = document.getElementById(id).cloneNode(true); c.querySelectorAll('[aria-hidden="true"]').forEach(e => e.remove()); return c.textContent.trim(); }).join(' | '); })()`) ===
      `C2.1 ${facts.fields[0].label} | Now`,
    "each input is named by its row and its column (the visual-only * left out)",
  );
  await shot("c2-facts");

  await next();
  check([`/apply/step/${STEP}`, `/apply/step/${STEP}/facts`].includes(await path()), "Next with empty figures stays");
  check((await errorOf(cell("C2.1", "ago_36m"))) === M.required_figure, `each empty cell: "${M.required_figure}", inline`);
  check((await activeId()) === cell("C2.1", "ago_36m"), "focus on the first invalid cell");
  check(await waitFor(attention, "attention"), "Next with errors marks C2 Needs attention");
  check(await panelStatus("Needs attention"), "side panel: C2 Needs attention");
  await checkNoLeaks(page, "facts");

  const values = { "C2.1": [6, 8], "C2.2": [0, 9], "C2.3": [5, 5], "C2.4": [1, 2] };
  for (const [code, [ago, now]] of Object.entries(values)) {
    await fill(cell(code, "ago_36m"), String(ago));
    await fill(cell(code, "now"), String(now));
  }
  await next();
  check((await errorOf(cell("C2.2", "now"))) === M.lte, `of whom women above its total (9 > 8): "${M.lte}"`);
  await fill(cell("C2.1", "now"), "10");
  check((await errorOf(cell("C2.2", "now"))) === null, "changing the total clears the of-whom error (lte depends on it)");
  await next();
  check(await waitFor(async () => (await path()) === `/apply/step/${STEP}/applies`, "applies"), "valid figures move to What applies to you");
  check(
    await waitFor(() => cat("figures::text") === '{"C2.1": {"now": 10, "ago_36m": 6}, "C2.2": {"now": 9, "ago_36m": 0}, "C2.3": {"now": 5, "ago_36m": 5}, "C2.4": {"now": 2, "ago_36m": 1}}', "db figures"),
    "saved: figures by row code and column, as numbers",
  );
  check(await waitFor(async () => (await segment("facts")).includes("bg-gold"), "gold facts"), "Facts and figures segment turns gold once complete");
  check(attention(), "facts now pass, but the other sub-steps still have errors: C2 stays Needs attention");
  check(await panelStatus("Needs attention"), "side panel still shows Needs attention on What applies to you");

  // --- What applies to you ---------------------------------------------------
  const applies = sub("applies").fields[0];
  const ta = await bodyText();
  check(ta.includes(`${applies.code} ${applies.label}`) && applies.options.every((o) => ta.includes(o.label)), "C2.5 question and options from the JSON");
  await next();
  check((await errorOf("applies")) === M.required_multi, `no tick: ${M.required_multi}`);
  check(
    await evaluate(`(() => {
      const legend = document.getElementById('applies-legend');
      return [...legend.querySelectorAll('.sr-only')].map(e => e.textContent.trim()).join('|') === ${JSON.stringify(form.uiText.a11y.groupRequired)} &&
        [...document.querySelectorAll('#applies input')].every(i => !i.hasAttribute('aria-required'));
    })()`),
    "What applies to you: \"required\" once as hidden text in the legend; tick boxes not marked required (decision 61)",
  );
  check((await activeId()) === `applies-${applies.options[0].value}`, "focus on the first option");
  check((await cardBorder(`applies-${applies.options[0].value}`)) === RED, "option cards get the red border");
  await clickLabel(applies.options[0].label);
  await clickLabel("None of these");
  check((await checked("applies-none_of_these")) && !(await checked(`applies-${applies.options[0].value}`)), "None of these clears the other ticks");
  await clickLabel(applies.options[1].label);
  check(!(await checked("applies-none_of_these")), "another tick clears None of these");
  await next();
  check(await waitFor(async () => (await path()) === `/apply/step/${STEP}/stand`, "stand"), "moves to Where you stand");
  check(await waitFor(() => cat("applies::text") === `{${applies.options[1].value}}`, "db applies"), "saved: option codes");

  // --- Where you stand -------------------------------------------------------
  const stand = sub("stand").fields[0];
  const ts = await bodyText();
  check(stand.options.every((o) => ts.includes(o.label)), "the four statements from the JSON");
  check(
    await evaluate("[...document.querySelectorAll('#where_you_stand label')].map(l => l.innerText.trim().slice(0, 1)).join('') === '1234'"),
    "statement cards numbered 1 to 4",
  );
  const html = await evaluate("document.documentElement.outerHTML");
  check(!html.includes('"spectrum"') && !/\b(negative|aware|proactive|strategic)\b/i.test(ts), "no spectrum labels on the page or in its data (decision 9)");
  await checkNoLeaks(page, "where you stand");
  await evaluate("document.getElementById('where_you_stand-2').closest('label').click()");
  check(await checked("where_you_stand-2"), "statement 2 chosen");
  await next();
  check(await waitFor(async () => (await path()) === `/apply/step/${STEP}/star`, "star"), "moves to Your story");
  check(await waitFor(() => cat("where_you_stand") === "2", "db stand"), "saved as the number 2");

  // --- Your story ------------------------------------------------------------
  const star = sub("star");
  const tr = await bodyText();
  check(tr.includes(`${star.code} ${star.instruction}`), "instruction line with its code");
  check(star.fields.every((f) => tr.includes(f.label) && tr.includes(f.prompt)), "S, T, A, R labels and prompts from the JSON");
  check(!(await evaluate("document.querySelector('details').open")), "the STAR example is closed at first");
  await evaluate("document.querySelector('details summary').click()");
  await sleep(200);
  check((await bodyText()).includes(form.starExample.S) && (await bodyText()).includes(form.starExample.note), "See an example STAR story opens the JSON example");
  await fill("star_situation", Array.from({ length: 101 }, (_, i) => `w${i}`).join(" "));
  check((await bodyText()).includes("101 / 100 words"), "live word counter, typing not blocked");
  await next();
  check((await errorOf("star_situation")) === M.word_limit.replace("{limit}", "100"), "over 100 words: Use 100 words or fewer.");
  check((await errorOf("star_task")) === M.required_text, `empty step: "${M.required_text}"`);
  await fill("star_situation", form.starExample.S);
  await fill("star_task", form.starExample.T);
  await fill("star_action", form.starExample.A);
  await fill("star_result", form.starExample.R);
  await shot("c2-star");
  await next();
  check(await waitFor(async () => (await path()) === `/apply/step/${STEP}/evidence`, "evidence"), "moves to Evidence");
  check(await waitFor(() => cat("star_result") === form.starExample.R, "db star"), "saved: STAR answers");
  check(attention(), "star passes, evidence still empty: C2 stays Needs attention");
  check(await panelStatus("Needs attention"), "side panel still shows Needs attention on Evidence");

  // --- Evidence --------------------------------------------------------------
  const te = await bodyText();
  check(te.includes(sub("evidence").note), "evidence note from the JSON");
  check(te.includes("Save files as PDF before you upload, and remove personal data."), "evidence helper text (decided 13 Dec)");
  check(te.includes("0 MB of 10 MB used") && te.includes("0 of 3 items"), "gauge starts at 0 MB, 0 of 3 items");
  check(te.includes("Up to 3 items, 10 MB in total. PDF only."), "upload hint says PDF only");
  await next();
  check((await errorOf("evidence_count")) === M.evidence_min, `Next with no items: ${M.evidence_min}`);
  const focused = await waitFor(async () => (await activeId()) === "evidence_count", "focus", 3000);
  check(focused, `focus on the upload input${focused ? "" : ` (focus is on: ${await evaluate("document.activeElement?.outerHTML.slice(0, 80)")})`}`);

  await setFiles("#evidence_count", [notes]);
  check(await waitFor(async () => (await bodyText()).includes("Only PDF files are accepted."), "not pdf"), "a non-PDF file is refused");
  await setFiles("#evidence_count", [fake]);
  check(await waitFor(async () => (await bodyText()).includes("Only PDF files are accepted."), "renamed"), "a renamed non-PDF (.pdf name) is refused by the file check");
  check(evidenceCount() === "0", "nothing stored for refused files");
  await setFiles("#evidence_count", [huge]);
  check(await waitFor(async () => (await bodyText()).includes("Huge_report.pdf would take this category over the 10 MB limit."), "too big"), "a file over 10 MB is refused, naming it");

  await setFiles("#evidence_count", [policy]);
  check(await waitFor(async () => (await bodyText()).includes("Promotion_criteria.pdf"), "listed"), "a PDF uploads and is listed");
  check((await errorOf("evidence_count")) === null, "adding an item clears the evidence error");
  check(await waitFor(async () => (await bodyText()).includes("1 of 3 items"), "1 of 3"), "gauge: 1 of 3 items");
  check((await bodyText()).includes("PDF · 1 KB"), "file details: PDF · size");
  check(await waitFor(() => evidenceCount() === "1", "db 1"), "stored in evidence_items");

  await fill("evidence-link", "example.org");
  await clickButton("Add link");
  check(await waitFor(async () => (await bodyText()).includes(M.link), "link rule"), `a link without http(s) is refused: "${M.link}"`);
  await fill("evidence-link", "https://example.org/policy");
  await clickButton("Add link");
  check(await waitFor(async () => (await bodyText()).includes("https://example.org/policy"), "link listed"), "a link is added and listed");
  check(await waitFor(async () => (await bodyText()).includes("2 items attached"), "2 attached"), "2 items attached");

  await setFiles("#evidence_count", [minutes]);
  check(
    await waitFor(async () => (await bodyText()).includes("You have attached the maximum of 3 items. Remove one to add another."), "max"),
    "at 3 items: the maximum message replaces the upload area and link field",
  );
  check(!(await visible("#evidence_count")) && !(await visible("#evidence-link")), "upload area and link field gone at the maximum");
  check(await waitFor(() => evidenceCount() === "3", "db 3"), "3 items stored");
  await shot("c2-evidence");

  // The button reads "Remove" with the item's name as hidden text (screen readers).
  check(
    await evaluate(`(() => { const b = [...document.querySelectorAll('li button')].find(b => b.textContent.replace(/\\s+/g, ' ').trim() === 'Remove https://example.org/policy'); if (!b) return false; b.click(); return true; })()`),
    "each Remove button names its item for screen readers",
  );
  check(await waitFor(async () => (await visible("#evidence_count")) && (await bodyText()).includes("2 of 3 items"), "removed"), "removing an item brings the upload area back");
  check(await waitFor(() => evidenceCount() === "2", "db 2"), "the item is deleted");

  await next();
  check(await waitFor(async () => (await path()) === `/apply/step/5/facts`, "C3"), "a complete C2 moves on to C3");
  check(await waitFor(() => !attention(), "cleared"), "every sub-step passes: Needs attention is cleared");

  // --- Real completion: gold segments, Complete --------------------------------
  await goto(`${BASE}/apply/step/${STEP}/evidence`);
  const gold = [];
  for (const k of ["facts", "applies", "stand", "star"]) gold.push((await segment(k)).includes("bg-gold"));
  check(gold.every(Boolean), "facts, applies, stand and star segments are gold");
  await goto(`${BASE}/apply/step/5/facts`);
  check(
    await waitFor(() => evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a[href="/apply/step/4"]')][0]?.innerText.includes('Complete')`), "complete"),
    "C2 shows Complete in the side panel",
  );

  // --- Not entered: Where you stand only, still required (decisions 40 to 42) ----
  const standSub = sub("stand");
  const panelHas = (text) => evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a[href="/apply/step/4"]')][0]?.innerText.includes(${JSON.stringify(text)})`);
  const panelSubs = () => evaluate(`[...document.querySelectorAll('aside nav[aria-label="Application steps"] a[href^="/apply/step/4/"]')].length`);
  await goto(`${BASE}/apply/step/${STEP}/facts`);
  await waitFor(async () => (await panelSubs()) > 0, "subs");
  check((await panelSubs()) === 5, "side panel: an entered category lists its five sub-steps");
  await clickLabel(C2.entry.noLabel);
  check(await waitFor(async () => (await bodyText()).includes(C2.entry.notEnteredNote), "note"), "No, don't enter it shows the note from the JSON at once");
  const document_text = await bodyText();
  check(!(await evaluate("!!document.querySelector('[data-segment]')")) && !(await evaluate("!!document.getElementById('figures.C2.1.now')")), "no sub-step progress and no other sub-step while not entered");
  check(
    (await bodyText()).includes(standSub.title) && standSub.fields[0].options.every((o) => document_text.includes(o.label)),
    "Where you stand is asked: the four statements",
  );
  check(await checked("where_you_stand-2"), "the answer chosen while entered is kept");
  check(await waitFor(() => cat("entered") === "f", "db not entered"), "saved: entered = false");
  check(await waitFor(() => panelHas("Not entered"), "not entered"), "side panel: Not entered (Where you stand answered)");
  check(await waitFor(async () => (await panelSubs()) === 0, "no subs"), "side panel: its sub-steps are hidden when not entered (decision 54)");
  await shot("c2-not-entered");

  // Without an answer: Next stops on it, as anywhere else.
  sql(`update public.application_categories set where_you_stand = null where application_id = '${draft}' and category = 'C2'`);
  await goto(`${BASE}/apply/step/${STEP}`);
  await waitFor(async () => (await bodyText()).includes(C2.entry.notEnteredNote), "reloaded");
  check(await checked("c2_entered-no"), "still not entered after a reload");
  check(!(await panelHas("Not entered")), "side panel: no Not entered label while Where you stand is unanswered");
  check((await panelSubs()) === 0, "side panel: no sub-steps under a category not entered, even before Where you stand is answered (decision 54)");
  await next();
  check((await path()) === `/apply/step/${STEP}` && (await errorOf("where_you_stand")) === M.required_stand, `Next without an answer: "${M.required_stand}", stays on the step`);
  check(await waitFor(() => panelHas("Needs attention"), "attention"), "side panel: Needs attention");
  await evaluate("document.getElementById('where_you_stand-4').closest('label').click()");
  await next();
  check(await waitFor(async () => (await path()) === "/apply/step/5/facts", "step 5"), "with an answer, Next moves on to the next category");
  check(await waitFor(() => cat("where_you_stand") === "4", "db stand 4"), "saved: where_you_stand = 4");
  check(await waitFor(() => panelHas("Not entered"), "not entered again"), "side panel: Not entered again");
  await clickButton("Back");
  check(await waitFor(async () => (await path()) === `/apply/step/${STEP}`, "back to 4"), "Back from step 5 returns to the not-entered category");
  check(await waitFor(async () => (await bodyText()).includes(C2.entry.notEnteredNote), "note again"), "it still asks Where you stand only");

  await goto(`${BASE}/apply/step/${STEP}/facts`);
  await waitFor(async () => (await bodyText()).includes(C2.entry.notEnteredNote), "note on /facts");
  await clickLabel(C2.entry.yesLabel);
  check(await waitFor(() => evaluate(`document.getElementById(${JSON.stringify(cell("C2.1", "now"))})?.value === '10'`), "re-entered"), "Yes, enter it brings the category back with its answers");
  check(await waitFor(() => cat("entered") === "t", "db entered"), "saved: entered = true");

  // --- Mobile -------------------------------------------------------------------
  await viewport(390, 844, true);
  await goto(`${BASE}/apply/step/${STEP}/facts`);
  check(!(await visible("thead")), "mobile: no column headings row");
  check(
    await evaluate(`(() => { const l = document.getElementById(${JSON.stringify(`${cell("C2.1", "ago_36m")}-label`)}); return l.offsetParent !== null && l.innerText.trim() === ${JSON.stringify(facts.columns[0].label)}; })()`),
    "mobile: the column label shows above each input",
  );
  check(
    await evaluate(`(() => { const a = document.getElementById(${JSON.stringify(cell("C2.1", "ago_36m"))}).getBoundingClientRect(); const b = document.getElementById(${JSON.stringify(cell("C2.1", "now"))}).getBoundingClientRect(); const r = document.getElementById('row-C2.1').getBoundingClientRect(); return a.top > r.bottom - 1 && Math.abs(a.top - b.top) < 2; })()`),
    "mobile: the row label stacks above its two inputs",
  );
  await shot("c2-facts-mobile");
  await goto(`${BASE}/apply/step/${STEP}/evidence`);
  await shot("c2-evidence-mobile");

  check(page.consoleErrors.length === 0, `no errors in the browser console${page.consoleErrors.length ? `: ${page.consoleErrors[0]}` : ""}`);
  check(page.dialogs.length === 0, `no unexpected browser dialogs${page.dialogs.length ? `: ${page.dialogs.join("; ")}` : ""}`);
} catch (e) {
  check(false, `script error: ${e.message}`);
} finally {
  deleteDraftsSince(started);
  await page.close();
  rmSync(dir, { recursive: true, force: true });
}
finish();
