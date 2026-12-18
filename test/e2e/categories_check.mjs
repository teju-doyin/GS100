// Browser check of categories C1, C3, C4 and C5 (steps 3, 5, 6, 7): the C2
// pattern (category_c2_check.mjs checks C2 in depth) applied to each, from
// docs/form-content.json: PRD 5.2, 5.5, 5.6, 6.3. Against a running app and
// the LOCAL Supabase stack (database and Storage). Prints PASS/FAIL lines
// and exits 1 on any failure. Harness and env vars: test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/categories_check.mjs
//
// Uploads one small test PDF per category to the local "evidence" bucket and
// deletes the drafts and users it created. Never point it at a shared or
// production database.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BASE, FORM, UUID, check, checkNoLeaks, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sleep, sql } from "./lib/browser.mjs";

/** errorMessages from the JSON (decision 50). */
const M = FORM.errorMessages;
const STEPS = { C1: 3, C3: 5, C4: 6, C5: 7 };
const NEXT_PATH = { C1: "/apply/step/4/facts", C3: "/apply/step/6/facts", C4: "/apply/step/7/facts", C5: "/apply/step/8" };

const dir = mkdtempSync(join(tmpdir(), "gs100-pdf-"));
const pdfPath = join(dir, "Policy.pdf");
writeFileSync(pdfPath, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

const page = await openBrowser({ port: 9336 });
const { evaluate, waitFor, path, bodyText, clickButton, clickLabel, fill, activeId, shot, viewport, goto, setFiles } = page;
const started = dbNow();
let draft = null;

const errorOf = (id) => evaluate(`document.getElementById(${JSON.stringify(`${id}-error`)})?.innerText ?? null`);
const checked = (id) => evaluate(`document.getElementById(${JSON.stringify(id)})?.checked === true`);
const cell = (code, col) => `figures.${code}.${col}`;
const next = async () => {
  await clickButton("Next");
  await sleep(400);
};
/**
 * Same figures, whatever the key order (jsonb reorders keys). A row never
 * typed in is not stored; it counts the same as a row of empty cells.
 */
const sameFigures = (a, b) => {
  const norm = (figs) =>
    Object.fromEntries(
      Object.keys(figs)
        .sort()
        .filter((row) => Object.values(figs[row]).some((v) => v !== null))
        .map((row) => [row, Object.fromEntries(Object.keys(figs[row]).sort().map((c) => [c, figs[row][c]]))]),
    );
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
};

/** The value typed into each cell: totals 10, "of whom" 4, percentages 40; special rows as given. */
function answers(rows, special = {}) {
  const out = {};
  for (const r of rows) {
    out[r.code] = {};
    for (const col of r.columns) out[r.code][col] = r.code in special ? special[r.code][col] : r.type === "percentage" ? "40" : r.lte ? "4" : "10";
  }
  return out;
}

try {
  await viewport(1280, 1100);
  await goto(`${BASE}/apply/start`);
  await waitFor(async () => (await path()) === "/apply/step/1", "step 1");
  draft = newestDraft(started);
  check(UUID.test(draft), "a new draft exists");

  for (const [code, step] of Object.entries(STEPS)) {
    const def = FORM.categories.find((c) => c.code === code);
    const sub = (key) => def.subSteps.find((s) => s.key === key);
    const cat = (cols) => sql(`select ${cols} from public.application_categories where application_id = '${draft}' and category = '${code}'`);
    const panel = (status) =>
      waitFor(
        () => evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a[href="/apply/step/${step}"]')][0]?.innerText.includes(${JSON.stringify(status)})`),
        `${code} ${status}`,
      );

    // --- Entry switch and facts and figures ----------------------------------
    await goto(`${BASE}/apply/step/${step}`);
    await waitFor(async () => (await bodyText()).includes(def.entry.label), `${code} entry`);
    const t = await bodyText();
    check(t.toUpperCase().includes(`CATEGORY ${def.code.slice(1)} OF 5 · ${code}`) && t.includes(def.title), `${code}: eyebrow and title from the JSON`);
    check(await checked(`${def.entry.id}-yes`), `${code}: "Are you entering this category?" defaults to Yes`);
    check(await evaluate("document.querySelectorAll('[data-segment]').length === 5"), `${code}: five-segment sub-step progress`);

    const facts = sub("facts");
    check(facts.fields.every((r) => t.includes(r.label) && t.includes(r.code)), `${code}: every figure row with its code (${facts.fields.length} rows)`);
    const optional = facts.fields.filter((r) => r.required === false);
    const marked = await evaluate(`JSON.stringify([...document.querySelectorAll('tbody th')].filter(th => th.innerText.includes('(optional)')).map(th => th.id))`);
    check(marked === JSON.stringify(optional.map((r) => `row-${r.code}`)), `${code}: optional rows marked "(optional)", required rows not (${optional.map((r) => r.code).join(", ") || "none"})`);

    await next();
    check((await path()).startsWith(`/apply/step/${step}`) && !(await path()).endsWith("/applies"), `${code}: Next with empty figures stays`);
    const required = facts.fields.filter((r) => r.required !== false);
    const reqErrors = await Promise.all(required.flatMap((r) => r.columns.map((col) => errorOf(cell(r.code, col)))));
    check(reqErrors.every((e) => e === M.required_figure), `${code}: every empty required cell shows "${M.required_figure}" inline`);
    const optErrors = await Promise.all(optional.flatMap((r) => r.columns.map((col) => errorOf(cell(r.code, col)))));
    check(optErrors.every((e) => e === null), `${code}: empty optional cells have no error`);
    check((await activeId()) === cell(facts.fields[0].code, "ago_36m"), `${code}: focus on the first invalid cell`);

    // Special rows: C3.3 may be negative (and blank 36 months ago); C5.3 stays blank.
    const special = {};
    if (code === "C3") special["C3.3"] = { ago_36m: "", now: "-4.5" };
    if (code === "C5") special["C5.3"] = { ago_36m: "", now: "" };
    const typed = answers(facts.fields, special);

    // "Of whom" above its total, and (C3) a pay gap over 100: errors, then fixed.
    const ofWhom = facts.fields.find((r) => r.lte);
    for (const [rowCode, cols] of Object.entries(typed)) for (const [col, v] of Object.entries(cols)) await fill(cell(rowCode, col), v);
    if (ofWhom) await fill(cell(ofWhom.code, "now"), "11");
    if (code === "C3") await fill(cell("C3.3", "now"), "150");
    if (ofWhom || code === "C3") {
      await next();
      if (ofWhom) check((await errorOf(cell(ofWhom.code, "now"))) === M.lte, `${code}: ${ofWhom.code} above its total: "${M.lte}"`);
      if (code === "C3") check((await errorOf(cell("C3.3", "now"))) === M.max.replace("{max}", "100"), "C3: a pay gap over 100% is refused: Enter 100 or less.");
      if (ofWhom) await fill(cell(ofWhom.code, "now"), typed[ofWhom.code].now);
      if (code === "C3") await fill(cell("C3.3", "now"), "-4.5");
    }
    if (code === "C3") {
      check(
        (await evaluate(`document.getElementById('${cell("C3.3", "now")}').inputMode`)) === "text" &&
          (await evaluate(`document.getElementById('${cell("C3.1", "now")}').inputMode`)) === "decimal",
        "C3: the pay gap cells get the full keyboard (minus sign); other cells the number pad",
      );
      // Numbers only (decision 38): letters and other characters never appear, typed or pasted;
      // a decimal point is kept, and a minus sign only where negative values are allowed (C3.3).
      const valueOf = (id) => evaluate(`document.getElementById(${JSON.stringify(id)}).value`);
      await fill(cell("C3.1", "now"), "-1,250.5.0%");
      check((await valueOf(cell("C3.1", "now"))) === "1250.50", "C3: pasted text in a figure keeps digits and one decimal point, no minus sign (C3.1)");
      await fill(cell("C3.3", "now"), "-4.5 per cent");
      check((await valueOf(cell("C3.3", "now"))) === "-4.5", "C3: the pay gap keeps its minus sign, letters dropped (C3.3)");
      await fill(cell("C3.1", "now"), "10");
      await evaluate(`(() => { const i = document.getElementById('${cell("C3.1", "now")}'); i.focus(); i.setSelectionRange(1, 1); })()`);
      await page.send("Input.insertText", { text: "a5" });
      await sleep(150);
      check(
        (await valueOf(cell("C3.1", "now"))) === "150" && (await evaluate(`document.getElementById('${cell("C3.1", "now")}').selectionStart`)) === 2,
        "C3: typing a letter shows nothing and the caret stays in place (1|0 + 'a5' = 15|0)",
      );
      await fill(cell("C3.1", "now"), typed["C3.1"].now);
      await shot("c3-facts");
    }
    await next();
    check(await waitFor(async () => (await path()) === `/apply/step/${step}/applies`, `${code} applies`), `${code}: valid figures move to What applies to you`);
    const expected = Object.fromEntries(
      Object.entries(typed).map(([rowCode, cols]) => [rowCode, Object.fromEntries(Object.entries(cols).map(([c, v]) => [c, v === "" ? null : Number(v)]))]),
    );
    check(await waitFor(() => sameFigures(JSON.parse(cat("figures::text") || "{}"), expected), `${code} db figures`), `${code}: figures saved as numbers${code === "C3" ? " (C3.3 now = -4.5, 36 months ago empty)" : code === "C5" ? " (C5.3 empty)" : ""}`);

    // --- What applies to you ---------------------------------------------------
    const applies = sub("applies").fields[0];
    const ta = await bodyText();
    check(ta.includes(`${applies.code} ${applies.label}`) && applies.options.every((o) => ta.includes(o.label)), `${code}: ${applies.code} question and options from the JSON`);
    await next();
    check((await errorOf("applies")) === M.required_multi, `${code}: no tick: ${M.required_multi}`);
    await clickLabel(applies.options[0].label);
    await clickLabel("None of these");
    check((await checked("applies-none_of_these")) && !(await checked(`applies-${applies.options[0].value}`)), `${code}: None of these clears the other ticks`);
    await clickLabel(applies.options[0].label);
    await next();
    check(await waitFor(async () => (await path()) === `/apply/step/${step}/stand`, `${code} stand`), `${code}: moves to Where you stand`);
    check(await waitFor(() => cat("applies::text") === `{${applies.options[0].value}}`, `${code} db applies`), `${code}: saved as the option code`);

    // --- Where you stand -------------------------------------------------------
    const stand = sub("stand").fields[0];
    const ts = await bodyText();
    check(stand.options.every((o) => ts.includes(o.label)), `${code}: the four statements from the JSON`);
    check(
      await evaluate("[...document.querySelectorAll('#where_you_stand label')].map(l => l.innerText.trim().slice(0, 1)).join('') === '1234'"),
      `${code}: statement cards numbered 1 to 4`,
    );
    check(!/\b(negative|aware|proactive|strategic)\b/i.test(ts) && !(await evaluate("document.documentElement.outerHTML.includes('\"spectrum\"')")), `${code}: no spectrum labels on the page or in its data`);
    if (code === "C1") await checkNoLeaks(page, `${code} where you stand`);
    await evaluate("document.getElementById('where_you_stand-3').closest('label').click()");
    await next();
    check(await waitFor(async () => (await path()) === `/apply/step/${step}/star`, `${code} star`), `${code}: moves to Your story`);
    check(await waitFor(() => cat("where_you_stand") === "3", `${code} db stand`), `${code}: saved as the number 3`);

    // --- Your story ------------------------------------------------------------
    const star = sub("star");
    const tr = await bodyText();
    check(tr.includes(`${star.code} ${star.instruction}`) && star.fields.every((f) => tr.includes(f.label) && tr.includes(f.prompt)), `${code}: ${star.code} instruction, S, T, A, R labels and prompts from the JSON`);
    check(await evaluate("!!document.querySelector('details summary')"), `${code}: the STAR example is offered`);
    await next();
    check((await errorOf("star_situation")) === "Situation cannot be empty.", `${code}: empty story: Situation cannot be empty.`);
    for (const [id, letter] of [["star_situation", "S"], ["star_task", "T"], ["star_action", "A"], ["star_result", "R"]]) await fill(id, `${code} ${letter} test answer.`);
    await next();
    check(await waitFor(async () => (await path()) === `/apply/step/${step}/evidence`, `${code} evidence`), `${code}: moves to Evidence`);
    check(await waitFor(() => cat("star_result") === `${code} R test answer.`, `${code} db star`), `${code}: STAR answers saved`);
    check((await panel("Needs attention")) && sql(`select ${step} = any(attention_steps) from public.applications where id = '${draft}'`) === "t", `${code}: Needs attention while evidence is still missing`);

    // --- Evidence --------------------------------------------------------------
    check((await bodyText()).includes(sub("evidence").note), `${code}: evidence note from the JSON`);
    await setFiles("#evidence_count", [pdfPath]);
    check(await waitFor(async () => (await bodyText()).includes("1 of 3 items"), `${code} uploaded`), `${code}: a PDF uploads and is listed`);
    check(sql(`select count(*) from public.evidence_items where application_id = '${draft}' and category = '${code}'`) === "1", `${code}: stored under ${code}`);
    await next();
    check(await waitFor(async () => (await path()) === NEXT_PATH[code], `${code} done`), `${code}: a complete category moves on to ${NEXT_PATH[code]}`);
    check(await panel("Complete"), `${code}: side panel shows Complete`);
  }

  // Mobile: the optional marker stays with its row label.
  await viewport(390, 844, true);
  await goto(`${BASE}/apply/step/5/facts`);
  check(
    await evaluate("(() => { const th = document.getElementById('row-C3.3'); return th.offsetParent !== null && th.innerText.includes('(optional)'); })()"),
    "mobile: C3.3 row label with (optional)",
  );
  check((await evaluate(`document.getElementById('${cell("C3.3", "now")}').value`)) === "-4.5", "a resumed draft shows the negative pay gap as typed");
  await shot("c3-facts-mobile");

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
