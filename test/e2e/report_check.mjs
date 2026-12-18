// Browser check of the confirmation page and the Gender Spectrum report
// (PRD 4.3, 4.4): submits five drafts that land on each of the four levels
// plus a tie, and checks the report's text against docs/report-content.json
// (that level's text only, statements word for word for all five categories,
// entered or not, with no "Not entered" label (decisions 40, 41), the
// strongest-category badges, the case study left out at Gender Strategic,
// "Reviewers are now scoring your application"),
// the page order and copy, and that Download PDF saves a two-page A4 PDF
// with Poppins embedded. Also: the Review hint on a category never opened.
// Against a running app and the LOCAL Supabase database. Prints PASS/FAIL
// lines and exits 1 on any failure. Harness and env vars: lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/report_check.mjs
//
// Deletes every application it created. Never point it at a shared or
// production database.
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  BASE,
  FORM,
  OUT,
  UUID,
  VALID_A_AND_B_SQL,
  check,
  checkNoLeaks,
  dbNow,
  deleteDraftsSince,
  finish,
  newestDraft,
  openBrowser,
  sleep,
  sql,
  validFigures,
} from "./lib/browser.mjs";

const REPORT = JSON.parse(readFileSync(new URL("../../docs/report-content.json", import.meta.url), "utf8"));
const page = await openBrowser({ port: 9339 });
const { evaluate, waitFor, path, bodyText, clickButton, shot, viewport, goto } = page;
const started = dbNow();
const created = [];

const label = (n) => FORM.spectrum.levels.find((l) => l.value === n).label;
const statement = (code, n) =>
  FORM.categories.find((c) => c.code === code).subSteps.find((s) => s.key === "stand").fields[0].options.find((o) => o.value === n).label;
const text = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText.trim() ?? null`);

// Where you stand in all five categories (decision 40); `entered` lists the categories entered.
const ALL = ["C1", "C2", "C3", "C4", "C5"];
const SCENARIOS = [
  // Entered only (2, 2, 1) the mode would be 2; all five (1, 2, 2, 1, 1) give 1.
  { name: "Gender Negative", positions: { C1: 1, C2: 2, C3: 2, C4: 1, C5: 1 }, entered: ["C1", "C2", "C3"], overall: 1, highest: 2 },
  // The strongest category (C4, 3) is one not entered.
  { name: "Gender Aware", positions: { C1: 2, C2: 2, C3: 1, C4: 3, C5: 2 }, entered: ["C1"], overall: 2, highest: 3, untouched: true },
  { name: "Gender Proactive", positions: { C1: 3, C2: 3, C3: 2, C4: 3, C5: 4 }, entered: ["C1", "C2", "C3", "C5"], overall: 3, highest: 4 },
  { name: "Gender Strategic", positions: { C1: 4, C2: 4, C3: 4, C4: 4, C5: 4 }, entered: ALL, overall: 4, highest: 4 },
  { name: "tie 2, 2, 4, 4, 1", positions: { C1: 2, C2: 2, C3: 4, C4: 4, C5: 1 }, entered: ALL, overall: 2, highest: 4 },
];

const downloads = join(OUT, "downloads");

/** Not entered, with its Where you stand answer (decision 40). */
const notEnteredRow = (draft, code, pos) =>
  sql(`insert into public.application_categories (application_id, category, entered, where_you_stand) values ('${draft}', '${code}', false, ${pos})`);

/** A valid draft: the `entered` categories answered in full, the rest not entered (or left untouched), all at `positions`. */
function seed(draft, positions, entered, { untouched = false } = {}) {
  sql(`update public.applications set ${VALID_A_AND_B_SQL},
       decl_1 = true, decl_2 = true, decl_3 = true, decl_4 = true, decl_5 = true where id = '${draft}'`);
  for (const c of FORM.categories) {
    if (!entered.includes(c.code)) {
      if (!untouched) notEnteredRow(draft, c.code, positions[c.code]);
      continue;
    }
    const applies = c.subSteps.find((s) => s.key === "applies").fields[0].options.find((o) => !o.exclusive).value;
    sql(`insert into public.application_categories (application_id, category, entered, figures, applies, where_you_stand,
           star_situation, star_task, star_action, star_result)
         values ('${draft}', '${c.code}', true, '${JSON.stringify(validFigures(c.code))}', '{${applies}}', ${positions[c.code]},
           'Situation.', 'Task.', 'Action.', 'Result.')`);
    sql(`insert into public.evidence_items (application_id, category, kind, url) values ('${draft}', '${c.code}', 'link', 'https://example.org/${c.code}')`);
  }
}

async function downloadPdf(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  await page.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: dir }).catch(() =>
    page.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: dir }),
  );
  await evaluate("document.getElementById('download-pdf').click()");
  let file = null;
  await waitFor(async () => {
    const done = readdirSync(dir).filter((f) => f.endsWith(".pdf"));
    file = done[0] ? join(dir, done[0]) : null;
    return file !== null;
  }, "pdf download", 30000);
  if (!file) return null;
  await sleep(300); // let the write finish
  return { name: file.split(/[\\/]/).pop(), bytes: readFileSync(file) };
}

try {
  await viewport(1280, 1100);
  for (const [i, s] of SCENARIOS.entries()) {
    const tag = `[${s.name}]`;
    await goto(`${BASE}/apply/start`);
    await waitFor(async () => (await path()) === "/apply/step/1", "step 1");
    const draft = newestDraft(started);
    check(UUID.test(draft), `${tag} a new draft`);
    created.push(draft);
    seed(draft, s.positions, s.entered, { untouched: s.untouched });

    // --- Review: the hint on categories never opened ---------------------------------
    await goto(`${BASE}/apply/review`);
    await waitFor(async () => (await bodyText()).includes("categories entered"), "review");
    if (s.untouched) {
      const hints = await evaluate(`[3,4,5,6,7].map(n => document.getElementById('review-' + n + '-untouched')?.innerText ?? null)`);
      check(hints[0] === null, `${tag} Review: no hint on C1 (answered)`);
      check(
        hints.slice(1).every((h) => h === "[TBC: Choose whether to enter this category]"),
        `${tag} Review: C2 to C5, never opened, say "[TBC: Choose whether to enter this category]"`,
      );
      check(
        (await evaluate(`document.querySelector('[data-review-step="4"]').innerText`)).includes("Needs attention"),
        `${tag} Review: an untouched category counts as entered, so it needs attention`,
      );
      await shot("review-untouched");
      for (const code of ["C2", "C3", "C4", "C5"]) notEnteredRow(draft, code, s.positions[code]);
      await goto(`${BASE}/apply/review`);
      await waitFor(async () => (await bodyText()).includes("categories entered"), "review");
      check(
        (await evaluate(`document.querySelectorAll('[id$="-untouched"]').length`)) === 0,
        `${tag} Review: no hint once the categories are skipped`,
      );
    }

    // --- Submit ----------------------------------------------------------------------
    await clickButton("Submit application");
    check(await waitFor(async () => (await path()) === "/apply/submitted", "submitted"), `${tag} submitted`);
    await waitFor(async () => (await text("#report-headline")) !== null, "report");
    const stored = sql(`select spectrum_overall || '|' || spectrum_highest from public.applications where id = '${draft}'`);
    check(stored === `${s.overall}|${s.highest}`, `${tag} stored spectrum ${s.overall}|${s.highest}`);

    // Page order and copy (PRD 4.3)
    const order = await evaluate(`(() => {
      const ids = ['thank-you', 'submitted-categories', 'answers-title', 'report', 'download-now', 'what-next', 'not-commitment'];
      const els = ids.map(id => document.getElementById(id));
      if (els.some(e => !e)) return 'missing: ' + ids.filter((_, i) => !els[i]).join(',');
      return els.every((e, i) => i === 0 || (els[i - 1].compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)) ? 'ok' : 'out of order';
    })()`);
    check(order === "ok", `${tag} page order: thank-you, categories, answers, report, download notice, what next, closing line (${order})`);
    check((await text("#confirmation h1")) === "Application submitted", `${tag} heading "Application submitted"`);
    check(
      (await text("#thank-you")) === `Thank you. We have received the application from Test Business Ltd for the ${FORM.config.programmeName}.`,
      `${tag} thank-you line names the business; no email sentence`,
    );
    const titles = FORM.categories.filter((c) => s.entered.includes(c.code)).map((c) => c.title);
    check((await text("#submitted-categories")) === `Categories entered ${titles.join(", ")}`, `${tag} categories entered: ${titles.length}`);
    const cards = await evaluate("[document.querySelectorAll('#confirmation [data-review-step]').length, [...document.querySelectorAll('#confirmation [data-review-step] a, #confirmation [data-review-step] button')].map(e => e.outerHTML.slice(0, 80)).join(' | ')]");
    check(cards[0] === 10 && cards[1] === "", `${tag} answers: ten read-only cards, no Edit (${cards[0]} cards${cards[1] ? '; ' + cards[1] : ''})`);
    const skipped = FORM.categories.findIndex((c) => !s.entered.includes(c.code));
    if (skipped >= 0) {
      const code = FORM.categories[skipped].code;
      const card = await evaluate(`document.querySelector('#confirmation [data-review-step="${skipped + 3}"]').innerText`);
      check(
        card.includes("Not entered") && card.includes(statement(code, s.positions[code])) && !card.includes("Evidence"),
        `${tag} answers: a category not entered says Not entered and shows its Where you stand only (${code})`,
      );
    }
    check((await text("#download-now")) === "[TBC: This page cannot be reopened. Download your report now.]", `${tag} the [TBC] download-now notice`);
    const next = await evaluate(`[...document.querySelectorAll('#what-next li')].map(li => li.innerText.replace(/\\s+/g, ' ').trim())`);
    check(
      next.length === 4 && next[0].includes("Calls close on [TBC]") && next[2].includes("The list is announced on 8 March 2027") && next[3].includes("on [TBC]"),
      `${tag} What happens next: four items; unset dates [TBC], list date from config`,
    );
    check((await text("#not-commitment")) === "Being listed is not a commitment by Alitheia to invest.", `${tag} closing line`);

    // The report (PRD 4.4, report-content.json)
    const lvl = REPORT.levels[String(s.overall)];
    check((await text("#report-title")) === "Test Business Ltd", `${tag} report title: the business name`);
    check(/^Submitted \d{1,2} [A-Z][a-z]+ \d{4}$/.test(await text("#report-submitted")), `${tag} "Submitted {date}", no reference`);
    check((await text("#report-headline")) === `Your business can be said to be ${label(s.overall)}.`, `${tag} headline names ${label(s.overall)}`);
    check((await text("#report-meaning")) === lvl.meaning, `${tag} "This means" text of level ${s.overall}`);
    check(
      (await evaluate(`document.querySelector('#report-strip [aria-current="step"]')?.dataset.level`)) === String(s.overall),
      `${tag} "You are here" on level ${s.overall}`,
    );
    const rows = await evaluate(`[...document.querySelectorAll('#report [data-category]')].map(li => ({
      code: li.dataset.category,
      level: li.querySelector('[data-level-label]').innerText.trim(),
      badge: li.querySelector('[data-badge]')?.innerText.trim() ?? null,
      text: li.innerText,
    }))`);
    check(rows.length === 5, `${tag} five category rows`);
    const rowOk = rows.every((r) => {
      const pos = s.positions[r.code];
      return (
        r.level === label(pos) &&
        r.text.includes(`You chose: "${statement(r.code, pos)}"`) &&
        (pos === s.highest ? r.badge?.toLowerCase() === REPORT.common.categories.strongestBadge.toLowerCase() : r.badge === null)
      );
    });
    const badged = rows.filter((r) => r.badge).map((r) => r.code);
    check(rowOk, `${tag} rows: all five with level labels and statements word for word, badges on ${badged.join(", ")}`);
    check(!(await text("#report")).includes("Not entered"), `${tag} no "Not entered" label in the report`);
    const next2 = await text("#report-next");
    check(
      next2.toLowerCase().includes(lvl.nextSteps.eyebrow.toLowerCase()) &&
        next2.toLowerCase().includes((lvl.nextSteps.title ?? REPORT.common.nextStepsTitle).toLowerCase()) &&
        lvl.nextSteps.steps.every((st) => next2.includes(st)),
      `${tag} next steps: "${lvl.nextSteps.eyebrow}", the title rule and three steps`,
    );
    const cs = await text("#report-case-study");
    if (lvl.caseStudy) {
      check(
        cs?.includes(lvl.caseStudy.company) &&
          cs.includes(`started as a ${label(lvl.caseStudy.fromLevel)} company and moved to ${label(lvl.caseStudy.toLevel)}.`) &&
          cs.includes(lvl.caseStudy.situation) &&
          cs.includes(lvl.caseStudy.achieved),
        `${tag} case study: ${label(lvl.caseStudy.fromLevel)} to ${label(lvl.caseStudy.toLevel)}, [TBC] text as-is`,
      );
    } else {
      check(cs === null, `${tag} no case study at Gender Strategic`);
    }
    const about = await text("#report-about");
    check(about.includes("The list is announced on 8 March 2027.") && about.includes(`Questions: ${FORM.config.contactEmail}`), `${tag} About this report: date and contact filled`);
    check(
      REPORT.common.about.bullets.slice(0, 2).every((b) => about.includes(b)) &&
        about.includes("Reviewers are now scoring your application.") &&
        about.includes('in all five categories') &&
        !about.includes("scoring your stories"),
      `${tag} About this report: "Reviewers are now scoring your application" and "all five categories" (report-content.json 0.3)`,
    );
    const body = await bodyText();
    const others = [1, 2, 3, 4].filter((n) => n !== s.overall).flatMap((n) => [REPORT.levels[n].meaning, REPORT.levels[n].nextSteps.eyebrow]);
    check(!others.some((o) => body.includes(o)), `${tag} no other level's text on the page`);
    check(!/\{\w+\}/.test(body), `${tag} no unfilled {placeholders}`);

    // --- Download PDF -------------------------------------------------------------------
    const pdf = await downloadPdf(join(downloads, String(i + 1)));
    check(pdf !== null, `${tag} Download PDF saves a file`);
    if (pdf) {
      const raw = pdf.bytes.toString("latin1");
      const pages = (raw.match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
      const a4 = /\/MediaBox\s*\[\s*0\s+0\s+595\.2\d*\s+841\.8\d*\s*\]/.test(raw);
      const fonts = new Set((raw.match(/\/FontName\s*\/[A-Z]{6}\+([A-Za-z-]+)/g) ?? []).map((m) => m.split("+")[1]));
      check(raw.startsWith("%PDF-") && pdf.name === "gender-spectrum-report.pdf", `${tag} PDF: ${pdf.name}, ${pdf.bytes.length} bytes`);
      check(pages === 2 && a4, `${tag} PDF: two A4 pages (${pages})`);
      check([...fonts].length > 0 && [...fonts].every((f) => f.startsWith("Poppins")), `${tag} PDF: Poppins embedded (${[...fonts].join(", ")})`);
    }
    check((await text("#download-pdf")) === "Download PDF" && (await text("#pdf-status")) === "", `${tag} the button is ready again, no error`);
    await checkNoLeaks(page, `${tag} confirmation page`);
    await shot(`report-${s.overall}${s.name.startsWith("tie") ? "-tie" : ""}`);
  }

  check(page.consoleErrors.length === 0, `no errors in the browser console${page.consoleErrors.length ? `: ${page.consoleErrors[0]}` : ""}`);
  check(page.dialogs.length === 0, `no unexpected browser dialogs${page.dialogs.length ? `: ${page.dialogs.join("; ")}` : ""}`);
} catch (err) {
  check(false, `script error: ${err.message}`);
} finally {
  deleteDraftsSince(started);
  for (const id of created) sql(`delete from public.applications where id = '${id}'`);
  await page.close();
}
finish();
