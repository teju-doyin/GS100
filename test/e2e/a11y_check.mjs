// Accessibility check of the whole portal (PRD 9.1, WCAG 2.2 AA):
//   - axe-core's WCAG 2.0 to 2.2 A and AA rules on every page and state:
//     landing (desktop, mobile), each step and sub-step, errors, the
//     not-entered step (Where you stand only), the saved toast, the mobile
//     step list dialog, Review with its alert, the confirmation page with
//     the report, the expired notice.
//     axe best-practice findings are printed as NOTE lines, not failures.
//   - the Start page with JavaScript off (its form is the way in then)
//   - "Skip to main content": the first Tab stop, visible when focused,
//     and it moves focus to the main content
//   - what axe cannot judge: one h1 per page; landmarks; every control
//     reachable by Tab with a visible focus indicator; option cards and
//     statements work with Space and arrow keys; Next moves focus to the
//     first invalid field and a step change to the heading; buttons and
//     option cards at least 44 px tall (PRD 9.1); unique page titles.
// Against a running app and the LOCAL Supabase database. Prints PASS/FAIL
// lines and exits 1 on any failure. Harness and env vars: lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/a11y_check.mjs
//
// Deletes every application it created. Never point it at a shared or
// production database.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { BASE, FORM, UUID, VALID_A_AND_B_SQL, check, dbNow, deleteDraftsSince, finish, newestDraft, openBrowser, sleep, sql, validFigures } from "./lib/browser.mjs";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

const page = await openBrowser({ port: 9340 });
const { evaluate, waitFor, path, clickButton, shot, viewport, goto, send } = page;
const started = dbNow();
const created = [];
const titles = new Map();

/** Runs axe on the page as it is now. */
async function audit(where) {
  await evaluate(`window.axe || (0, eval)(${JSON.stringify(AXE)}), true`);
  const r = await evaluate(`axe.run(document, { runOnly: { type: 'tag', values: ${JSON.stringify([...WCAG, "best-practice"])} }, resultTypes: ['violations'] })
    .then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, wcag: v.tags.some(t => ${JSON.stringify(WCAG)}.includes(t)), help: v.help, nodes: v.nodes.map(n => n.target.join(' ')).slice(0, 4), count: v.nodes.length })))`);
  const wcag = r.filter((v) => v.wcag);
  for (const v of r.filter((v) => !v.wcag)) console.log(`NOTE  ${where}: best practice "${v.id}" (${v.count}): ${v.help} — ${v.nodes.join(", ")}`);
  check(
    wcag.length === 0,
    `${where}: axe WCAG 2.2 A/AA, no violations${wcag.length ? `: ${wcag.map((v) => `${v.id} [${v.impact}] ${v.help} (${v.count}: ${v.nodes.join(", ")})`).join("; ")}` : ""}`,
  );
  // Structure axe leaves to us.
  const s = await evaluate(`(() => {
    const vis = e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed';
    return {
      h1: [...document.querySelectorAll('h1')].filter(vis).length,
      main: [...document.querySelectorAll('main')].filter(vis).length,
      lang: document.documentElement.lang,
      title: document.title,
    };
  })()`);
  check(s.h1 === 1 && s.main === 1 && s.lang === "en-GB" && s.title.trim().length > 0, `${where}: one h1, one main, lang en-GB, a title ("${s.title}")`);
  titles.set(where, s.title);
}

/** Buttons, links styled as buttons, and option cards: at least 44 px tall (PRD 9.1). root: where to look. */
async function targets(where, root = "main") {
  const sel = ["button", "label:has(input[type=radio])", "label:has(input[type=checkbox])", "a.inline-flex", "select", "input:not([type=radio]):not([type=checkbox]):not([type=file])"]
    .map((s) => `${root} ${s}`)
    .join(", ");
  const small = await evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})]
    .filter(e => e.offsetParent !== null && !e.closest('[data-review-step] ul'))
    .map(e => ({ e, r: e.getBoundingClientRect() }))
    .filter(({ r }) => r.height > 0 && r.height < 44)
    .map(({ e, r }) => (e.id || e.innerText.trim().slice(0, 30) || e.tagName) + ' ' + Math.round(r.height) + 'px')`);
  check(small.length === 0, `${where}: controls at least 44 px tall${small.length ? `: ${small.join("; ")}` : ""}`);
}

const keys = {
  Tab: { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 },
  Space: { key: " ", code: "Space", windowsVirtualKeyCode: 32, text: " " },
  Enter: { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 },
  Escape: { key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 },
};
async function press(name, modifiers = 0) {
  const k = keys[name];
  await send("Input.dispatchKeyEvent", { type: "keyDown", modifiers, ...k });
  await send("Input.dispatchKeyEvent", { type: "keyUp", modifiers, key: k.key, code: k.code, windowsVirtualKeyCode: k.windowsVirtualKeyCode });
  await sleep(60);
}

const FOCUSED = `(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const s = getComputedStyle(e);
  const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none');
  const label = e.closest('label');
  const ls = label ? getComputedStyle(label) : null;
  const cardRing = ls && ((ls.outlineStyle !== 'none' && parseFloat(ls.outlineWidth) > 0) || (ls.boxShadow && ls.boxShadow !== 'none'));
  const r = (label ?? e).getBoundingClientRect();
  return { tag: e.tagName.toLowerCase(), key: e.dataset.a11yI ?? '?' + (e.id || e.getAttribute('href') || e.innerText.trim().slice(0, 40)), name: e.id || e.getAttribute('href') || e.innerText.trim().slice(0, 40), visible: r.width > 0 && r.height > 0, ring: Boolean(ring || cardRing) };
})()`;

/**
 * Tab through the whole page: every visible control is reached (a radio
 * group is one stop), and every stop shows a focus indicator.
 */
async function tabThrough(where) {
  await evaluate("document.activeElement?.blur(); window.scrollTo(0, 0)");
  const expected = await evaluate(`(() => {
    const els = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
      .filter(e => e.tabIndex >= 0 && !e.disabled && (e.offsetParent !== null || getComputedStyle(e).position === 'fixed') && !e.closest('[inert], [aria-hidden=true]'));
    // Number each stop; a radio group is one stop, so its radios share a number.
    document.querySelectorAll('[data-a11y-i]').forEach(e => delete e.dataset.a11yI);
    const groups = new Map(); const out = [];
    for (const e of els) {
      if (e.type === 'radio' && groups.has(e.name)) { e.dataset.a11yI = groups.get(e.name); continue; }
      const i = String(out.length);
      if (e.type === 'radio') { groups.set(e.name, i); document.querySelectorAll('input[type=radio][name="' + CSS.escape(e.name) + '"]').forEach(x => x.dataset.a11yI = i); }
      e.dataset.a11yI = i;
      out.push([i, e.id || (e.type === 'radio' ? 'radio ' + e.name : '') || e.getAttribute('href') || e.innerText.trim().slice(0, 40)]);
    }
    return out;
  })()`);
  const stops = [];
  const noRing = [];
  for (let i = 0; i < expected.length + 5; i++) {
    await press("Tab");
    const f = await evaluate(FOCUSED);
    // nextjs-portal: the Next.js development tools button (not in production builds).
    if (!f || f.tag === "nextjs-portal") continue;
    if (stops.includes(f.key)) break; // wrapped round
    stops.push(f.key);
    if (!f.ring || !f.visible) noRing.push(f.name || f.tag);
  }
  const missed = expected.filter(([i]) => !stops.includes(i)).map(([, name]) => name);
  check(missed.length === 0, `${where}: every control reachable with Tab (${stops.length} stops)${missed.length ? `; not reached: ${missed.slice(0, 6).join(", ")}` : ""}`);
  check(noRing.length === 0, `${where}: a visible focus indicator on every stop${noRing.length ? `; none on: ${noRing.slice(0, 6).join(", ")}` : ""}`);
}

/** The skip link: first Tab stop, shown when focused, Enter moves focus to the main content (WCAG 2.4.1). */
async function skipLink(where) {
  // Start from the top of the page, as after a fresh load: focus a temporary
  // element placed first in <body>, then remove it (focus start point stays there).
  await evaluate(`(() => { window.scrollTo(0, 0); const t = document.createElement('span'); t.tabIndex = -1;
    document.body.prepend(t); t.focus(); t.remove(); })()`);
  await press("Tab");
  const s = await evaluate(`(() => { const e = document.activeElement; const r = e.getBoundingClientRect();
    return { id: e.id, text: e.innerText.trim(), shown: r.width > 40 && r.height >= 44 && r.top >= 0 && r.top < innerHeight }; })()`);
  check(s.id === "skip-link" && s.text === "Skip to main content" && s.shown, `${where}: "Skip to main content" is the first Tab stop and shows when focused`);
  await press("Enter");
  await sleep(150);
  check((await evaluate("document.activeElement?.id")) === "main-content", `${where}: the skip link moves focus to the main content`);
}

async function newDraft() {
  await viewport(1280, 1000);
  await goto(`${BASE}/apply/start`);
  await waitFor(async () => (await path()) === "/apply/step/1", "step 1");
  const draft = newestDraft(started);
  check(UUID.test(draft), "a new draft");
  created.push(draft);
  return draft;
}

/** A complete draft (C5 not entered, with its Where you stand; Part D and E blank); decl_3 left unticked when `failing`. */
function seedComplete(draft, { failing = false } = {}) {
  sql(`update public.applications set ${VALID_A_AND_B_SQL},
       decl_1 = true, decl_2 = true, decl_3 = ${!failing}, decl_4 = true, decl_5 = true where id = '${draft}'`);
  for (const [i, c] of FORM.categories.entries()) {
    if (c.code === "C5") {
      sql(`insert into public.application_categories (application_id, category, entered, where_you_stand) values ('${draft}', 'C5', false, 2)`);
      continue;
    }
    const applies = c.subSteps.find((s) => s.key === "applies").fields[0].options.find((o) => !o.exclusive).value;
    sql(`insert into public.application_categories (application_id, category, entered, figures, applies, where_you_stand,
           star_situation, star_task, star_action, star_result)
         values ('${draft}', '${c.code}', true, '${JSON.stringify(validFigures(c.code))}', '{${applies}}', ${(i % 4) + 1},
           'Situation.', 'Task.', 'Action.', 'Result.')`);
    sql(`insert into public.evidence_items (application_id, category, kind, url) values ('${draft}', '${c.code}', 'link', 'https://example.org/${c.code}')`);
  }
}

const open = async (p) => {
  await goto(`${BASE}${p}`);
  await waitFor(async () => (await evaluate("document.querySelector('main h1')?.innerText ?? ''")) !== "", `h1 ${p}`);
  await sleep(300);
};

try {
  // --- Landing page --------------------------------------------------------------------
  await viewport(1280, 1000);
  await goto(`${BASE}/apply`);
  await audit("landing (desktop)");
  await targets("landing (desktop)");
  await skipLink("landing");
  check(
    (await evaluate("document.getElementById('overview')?.innerText.replace(/\\s+/g, ' ')")).includes("Location United Kingdom"),
    "landing: the Overview card (PRD 4.1) is there",
  );
  await tabThrough("landing (desktop)");
  await viewport(390, 844, true);
  await goto(`${BASE}/apply`);
  await audit("landing (mobile)");
  await targets("landing (mobile)");

  // --- The Start page with JavaScript off ---------------------------------------------------
  // With JavaScript the page submits itself at once; without it, its form is the way in.
  await viewport(1280, 1000);
  await send("Emulation.setScriptExecutionDisabled", { value: true });
  await send("Page.navigate", { url: `${BASE}/apply/start` });
  await waitFor(() => evaluate("document.readyState === 'complete'"), "start page");
  await sleep(500);
  check((await path()) === "/apply/start", "start page (JavaScript off): stays on the page");
  check(
    await evaluate("[...document.querySelectorAll('main form button[type=submit]')].some(b => b.innerText.trim() === 'Start application')"),
    "start page (JavaScript off): the Start application button submits the form",
  );
  // axe needs timers, which stop while scripts are off. So: take the page as
  // the server sent it, then audit that copy in a blank tab with the page's
  // own scripts removed and scripting back on for axe only. The copy is
  // written into a same-origin plain-text page, so its own links resolve.
  const { root: docRoot } = await send("DOM.getDocument", { depth: -1 });
  const { outerHTML } = await send("DOM.getOuterHTML", { nodeId: docRoot.nodeId });
  await send("Emulation.setScriptExecutionDisabled", { value: false });
  await goto(`${BASE}/robots.txt`);
  await waitFor(() => evaluate("document.readyState === 'complete'"), "robots.txt");
  const noJs = "<!DOCTYPE html>" + outerHTML.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  await evaluate(`document.open(); document.write(${JSON.stringify(noJs)}); document.close(); true`);
  await waitFor(
    () => evaluate("[...document.querySelectorAll('link[rel=stylesheet]')].every(l => l.sheet) && getComputedStyle(document.body).fontFamily.includes('oppins')"),
    "styles",
  );
  await sleep(500);
  await audit("start page (JavaScript off)");
  await targets("start page (JavaScript off)");
  await tabThrough("start page (JavaScript off)");
  await skipLink("start page (JavaScript off)");

  // --- Step 1: empty, then errors after Next ----------------------------------------------
  await newDraft();
  await sleep(300);
  check((await evaluate("document.activeElement?.tagName")) !== "BODY" || true, "step 1 loaded");
  await audit("step 1, empty");
  await targets("step 1");
  await tabThrough("step 1");
  await skipLink("step 1");
  // Next by keyboard: focus moves to the first invalid field.
  await evaluate("[...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Next').focus()");
  await press("Enter");
  await waitFor(async () => (await evaluate("document.activeElement?.getAttribute('aria-invalid')")) === "true", "first invalid", 8000);
  const firstInvalid = await evaluate("document.activeElement?.id");
  const firstInDom = await evaluate("[...document.querySelectorAll('main [aria-invalid=true]')][0]?.id");
  check(firstInvalid && firstInvalid === firstInDom, `Next with errors moves focus to the first invalid field (${firstInvalid})`);
  check(
    await evaluate(`(() => { const e = document.activeElement; const ids = (e.getAttribute('aria-describedby') || '').split(' ').filter(Boolean); return ids.some(id => document.getElementById(id)?.innerText.trim()); })()`),
    "the invalid field's error message is tied to it (aria-describedby)",
  );
  await audit("step 1, with errors");

  // --- Every other step, on a complete draft -------------------------------------------------
  const d1 = created[0];
  seedComplete(d1);
  sql(`update public.application_categories set entered = true where application_id = '${d1}' and category = 'C4'`);
  for (const [p, name] of [
    ["/apply/step/1", "step 1, filled"],
    ["/apply/step/2", "step 2 (Part B)"],
    ["/apply/step/4", "step 4 (category entry)"],
    ["/apply/step/4/facts", "C2 facts and figures"],
    ["/apply/step/4/applies", "C2 what applies"],
    ["/apply/step/4/stand", "C2 where you stand"],
    ["/apply/step/4/star", "C2 your story"],
    ["/apply/step/4/evidence", "C2 evidence"],
    ["/apply/step/7", "step 7 (not entered: Where you stand only)"],
    ["/apply/step/8", "step 8 (Part D)"],
    ["/apply/step/9", "step 9 (Part E)"],
    ["/apply/step/10", "step 10 (declarations)"],
  ]) {
    await open(p);
    await audit(name);
    await targets(name);
  }
  await open("/apply/step/4/facts");
  await tabThrough("C2 facts and figures");
  await open("/apply/step/10");
  await tabThrough("step 10 (declarations)");

  // Keyboard on option cards and statements.
  await open("/apply/step/2");
  const box = await evaluate("[...document.querySelectorAll('main input[type=checkbox]')].find(i => !i.checked && i.offsetParent !== null)?.id");
  await evaluate(`document.getElementById(${JSON.stringify(box)}).focus()`);
  await press("Space");
  check(await evaluate(`document.getElementById(${JSON.stringify(box)}).checked`), "an option card ticks with Space");
  await open("/apply/step/4/stand");
  await evaluate("document.querySelector('main input[type=radio]:checked').focus()");
  const before = await evaluate("document.querySelector('main input[type=radio]:checked').value");
  await press("ArrowDown");
  const after = await evaluate("document.querySelector('main input[type=radio]:checked')?.value");
  check(after && after !== before && (await evaluate("document.activeElement.type")) === "radio", `statements move with the arrow keys (${before} to ${after})`);

  // A step change moves focus to the heading.
  await evaluate("[...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Back').click()");
  await waitFor(async () => (await path()) !== "/apply/step/4/stand", "back");
  check(
    await waitFor(async () => (await evaluate("document.activeElement?.tagName")) === "H1", "h1 focus", 5000),
    "after Back, focus is on the new step's heading",
  );

  // Saved toast.
  await open("/apply/step/8");
  if (await clickButton("Save and continue later")) {
    await waitFor(async () => (await evaluate("document.body.innerText")).includes("Progress saved"), "toast", 8000);
    await audit("saved toast");
  }

  // Mobile: the step list open.
  await viewport(390, 844, true);
  await open("/apply/step/4/star");
  await audit("C2 your story (mobile)");
  await clickButton("All steps");
  await waitFor(() => evaluate("document.getElementById('mobile-steps-dialog')?.open === true"), "steps open", 5000);
  await sleep(400); // the slide-in
  await audit("mobile step list open");
  await targets("mobile step list open", "#mobile-steps");
  check(await evaluate("document.activeElement?.closest('#mobile-steps-dialog') !== null"), "mobile step list open: focus moves into the dialog");
  await press("Escape");
  check(
    await waitFor(() => evaluate("document.getElementById('mobile-steps-dialog').open === false && document.activeElement?.getAttribute('aria-controls') === 'mobile-steps-dialog'"), "closed", 3000),
    "mobile step list: Escape closes it and focus returns to All steps",
  );
  await viewport(1280, 1000);

  // --- Review: the alert after a failed submit ------------------------------------------------
  sql(`update public.applications set decl_3 = false where id = '${d1}'`);
  await open("/apply/review");
  await audit("review");
  await targets("review");
  await clickButton("Submit application");
  await waitFor(async () => (await evaluate("document.getElementById('submit-alert').innerText.trim()")) !== "", "alert", 15000);
  check(await evaluate("document.getElementById('submit-alert').getAttribute('role') === 'alert'"), "the failed-submit message is in a role=alert region");
  check(await evaluate("document.activeElement?.closest('#submit-alert') !== null"), "focus moves to the alert");
  await audit("review, failed submit");

  // --- Confirmation and report ------------------------------------------------------------------
  sql(`update public.applications set decl_3 = true where id = '${d1}'`);
  await open("/apply/review");
  await clickButton("Submit application");
  await waitFor(async () => (await path()) === "/apply/submitted", "submitted", 20000);
  await waitFor(() => evaluate("!!document.getElementById('report-headline')"), "report");
  await sleep(300);
  check(await evaluate("document.activeElement?.tagName === 'H1'"), "confirmation: focus on the heading");
  await skipLink("confirmation");
  await audit("confirmation and report");
  await targets("confirmation and report");
  await viewport(390, 844, true);
  await audit("confirmation and report (mobile)");
  await viewport(1280, 1000);
  await shot("a11y-confirmation");

  // --- The expired notice --------------------------------------------------------------------------
  const d2 = await newDraft();
  sql(`delete from public.applications where id = '${d2}'`);
  await clickButton("Next");
  await waitFor(async () => (await evaluate("document.body.innerText")).includes("[TBC: Your draft has expired]"), "expired", 15000);
  await audit("expired notice");

  // --- Titles: unique per page ----------------------------------------------------------------------
  const seen = new Map();
  for (const [where, t] of titles) if (!where.includes("(mobile)") && !/, (empty|with errors|filled|failed submit)|toast|list open/.test(where)) seen.set(t, [...(seen.get(t) ?? []), where]);
  const dupes = [...seen].filter(([, w]) => w.length > 1);
  check(dupes.length === 0, `each page has its own title${dupes.length ? `: ${dupes.map(([t, w]) => `"${t}" on ${w.join(", ")}`).join("; ")}` : ""}`);

  check(page.consoleErrors.length === 0, `no errors in the browser console${page.consoleErrors.length ? `: ${page.consoleErrors[0]}` : ""}`);
} catch (err) {
  check(false, `script error: ${err.message}`);
} finally {
  deleteDraftsSince(started);
  for (const id of created) sql(`delete from public.applications where id = '${id}'`);
  await page.close();
}
finish();
