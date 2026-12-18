// Browser check of the application shell (step 6, PRD 4.2, 5.1, 5.7, 8)
// against a running app and the LOCAL Supabase stack. Prints PASS/FAIL lines
// and exits 1 on any failure. Harness and env vars: test/e2e/lib/browser.mjs.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/shell_check.mjs
//
// Steps 1 and 2 have real fields (checked by steps_1_2_check.mjs); here their
// answers are written straight to the draft so the shell can be checked alone.
//
// While it runs it briefly: adds a trigger that refuses saves (failed-save
// check), switches save_later_enabled off, and deletes its own draft
// (expired-draft check). It puts everything back and deletes the drafts and
// users it created. Never point it at a shared or production database.
import {
  BASE,
  UUID,
  sleep,
  check,
  dbNow,
  deleteDraftsSince,
  FORM,
  finish,
  newestDraft as newestSince,
  openBrowser,
  sql,
  VALID_A_AND_B_SQL,
  validFigures,
} from "./lib/browser.mjs";

const UI = FORM.uiText;
const page = await openBrowser();
const { evaluate, waitFor, path, bodyText, visible, clickSel, clickButton, shot, viewport, goto, send, consoleErrors, dialogs } = page;

/** Every visible button, option card, drop-down, summary and step link shows the pointer cursor (decision 37). */
async function pointers(where) {
  const r = await evaluate(`(() => {
    const els = [...document.querySelectorAll('button:not(:disabled), label:has(> input:not(:disabled)), select:not(:disabled), summary, a[href]')].filter(e => e.offsetParent !== null);
    return { n: els.length, bad: els.filter(e => getComputedStyle(e).cursor !== 'pointer').map(e => e.tagName + ' ' + (e.innerText || '').trim().slice(0, 25)) };
  })()`);
  check(r.n > 0 && r.bad.length === 0, `${where}: pointer cursor on all ${r.n} clickable elements${r.bad.length ? `; not on: ${r.bad.join(" | ")}` : ""}`);
}

const started = dbNow();
const newestDraft = () => newestSince(started);
let draft = null;
const draftRow = () => sql(`select last_step || '|' || visited_steps::text from public.applications where id = '${draft}'`);

try {
  await viewport(1280, 1100);

  // 1. Start application → step 1
  await goto(`${BASE}/apply/start`);
  check(await waitFor(async () => (await path()) === "/apply/step/1", "step 1"), "Start application opens step 1");
  draft = newestDraft();
  check(UUID.test(draft), "a new draft exists for this browser");
  await waitFor(async () => (await bodyText()).includes("Step 1 of 11 · Business information"), "counter");
  const t1 = await bodyText();
  check(t1.includes("Step 1 of 11 · Business information") && t1.includes("0% complete"), "side panel: Step 1 of 11 · Business information, 0% complete");
  check(["About your business", "Categories · enter one to five", "Finish"].every((g) => t1.toUpperCase().includes(g.toUpperCase())), "step list grouped: About your business / Categories / Finish");
  check(t1.toUpperCase().includes("PART A · NOT SCORED"), "eyebrow Part A · Not scored");
  check(t1.includes("Save and continue later"), "Save and continue later shown (setting on)");
  await shot("desktop-step1");

  // Layout (decisions 36, 37): narrow blue margin, type one step smaller, only the main area scrolls.
  const layout = await evaluate(`(() => {
    const main = document.getElementById('main-content'), card = main.parentElement, outer = card.parentElement;
    return {
      pad: getComputedStyle(outer).paddingTop + ' ' + getComputedStyle(outer).paddingLeft,
      cardW: Math.round(card.getBoundingClientRect().width),
      h1: getComputedStyle(document.querySelector('main h1')).fontSize,
      body: getComputedStyle(main).fontSize,
    };
  })()`);
  check(layout.pad === "16px 16px" && layout.cardW === 1280 - 32, `desktop: 16 px blue margin, the card ${layout.cardW} px wide at 1280 px (${layout.pad})`);
  check(layout.h1 === "24px" && layout.body === "15px", `desktop: step heading 24 px (was 30), body text 15 px (was 16): ${layout.h1}, ${layout.body}`);
  const fixedPanel = await evaluate(`(() => {
    const main = document.getElementById('main-content'), aside = document.querySelector('aside');
    const before = aside.getBoundingClientRect().top;
    main.scrollTop = 400;
    const r = { scrolled: main.scrollTop > 0, same: aside.getBoundingClientRect().top === before, win: window.scrollY === 0, page: document.scrollingElement.scrollHeight <= innerHeight + 1 };
    main.scrollTop = 0;
    return r;
  })()`);
  check(fixedPanel.scrolled && fixedPanel.same && fixedPanel.win && fixedPanel.page, `desktop: only the main area scrolls; the side panel stays fixed (${JSON.stringify(fixedPanel)})`);

  // Decision 47: the card fills the screen height at any window size; the page never scrolls; no tagline row while it is empty.
  for (const [w, h] of [[1280, 1100], [1366, 640], [1920, 1080]]) {
    await viewport(w, h);
    await sleep(300);
    const fill = await evaluate(`(() => {
      const main = document.getElementById('main-content'), card = main.parentElement, outer = card.parentElement;
      const r = card.getBoundingClientRect();
      window.scrollTo(0, 500);
      return { top: Math.round(r.top), bottom: Math.round(innerHeight - r.bottom), page: document.scrollingElement.scrollHeight <= innerHeight, win: window.scrollY, footer: !!outer.querySelector(':scope > footer') };
    })()`);
    check(fill.top === 16 && fill.bottom === 16 && fill.page && fill.win === 0 && !fill.footer, `desktop ${w}×${h}: the card fills the height (16 px blue above and below), the page cannot scroll, no empty tagline row (${JSON.stringify(fill)})`);
  }
  await viewport(1280, 1100);
  const bars = await evaluate(`(() => {
    const main = document.getElementById('main-content');
    const rules = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch { return []; } }).map(r => r.cssText);
    return {
      overflowing: main.scrollHeight > main.clientHeight,
      width: main.offsetWidth - main.clientWidth,
      aside: document.querySelector('aside').classList.contains('thin-scrollbar'),
      noButtons: rules.some(t => t.includes('.thin-scrollbar::-webkit-scrollbar-button') && t.includes('display: none')),
    };
  })()`);
  check(bars.overflowing && bars.width === 8 && bars.aside && bars.noButtons, `thin scrollbars on the main area and side panel: 8 px (half the usual 16), no arrow buttons (${JSON.stringify(bars)})`);
  await pointers("step 1");

  // Steps 1 and 2 answered (their forms are checked by steps_1_2_check.mjs).
  sql(`update public.applications set ${VALID_A_AND_B_SQL} where id = '${draft}'`);
  // C1's facts answered too, so Next moves through its sub-steps (categories_check.mjs checks the forms).
  sql(`insert into public.application_categories (application_id, category, figures) values ('${draft}', 'C1', '${JSON.stringify(validFigures("C1"))}')`);
  await goto(`${BASE}/apply/step/1`);
  check(await waitFor(async () => (await evaluate("document.getElementById('a_business_name')?.value")) === "Test Business Ltd", "saved answers shown"), "a resumed draft shows its saved answers");

  // 2. Next: saves silently, updates last_step, moves on (from the bottom of the page)
  await evaluate("document.getElementById('main-content').scrollTop = 99999");
  await clickButton("Next");
  check(await waitFor(async () => (await path()) === "/apply/step/2", "step 2"), "Next moves to step 2");
  check(await waitFor(() => evaluate("document.getElementById('main-content').scrollTop === 0"), "top", 5000), "desktop: the next step starts at the top of the main area");
  check(await waitFor(() => draftRow() === "2|{1}", "db 2|{1}"), "Next saved: last_step = 2, step 1 visited");
  check(await waitFor(async () => (await bodyText()).includes("10% complete"), "10%"), "progress updates to 10% after the save");
  check(await evaluate(`[...document.querySelectorAll('nav[aria-label="Application steps"] a')][0].innerText.includes('Complete')`), "step 1 shows Complete (check icon with text)");

  // 3. Category sub-steps, Back
  await clickButton("Next");
  check(await waitFor(async () => (await path()) === "/apply/step/3/facts", "3/facts"), "Next from step 2 opens C1 Facts and figures");
  const t3 = await bodyText();
  check(t3.toUpperCase().includes("CATEGORY 1 OF 5 · C1"), "eyebrow Category 1 of 5 · C1");
  check(t3.includes("Step 1 of 5"), "sub-step counter Step 1 of 5");
  await shot("desktop-category");
  await pointers("category facts");
  await clickButton("Next");
  check(await waitFor(async () => (await path()) === "/apply/step/3/applies", "3/applies"), "Next moves through sub-steps");
  await clickButton("Back");
  check(await waitFor(async () => (await path()) === "/apply/step/3/facts", "back 3/facts"), "Back to the previous sub-step");
  await clickButton("Back");
  check(await waitFor(async () => (await path()) === "/apply/step/2", "back 2"), "Back from a category's first sub-step to step 2");

  // 4. Jump from the side panel
  await clickSel('nav[aria-label="Application steps"] a[href="/apply/step/8"]');
  check(await waitFor(async () => (await path()) === "/apply/step/8", "8"), "side panel jumps to step 8");
  check(await waitFor(() => draftRow().startsWith("8|"), "db last_step 8"), "jump saves last_step = 8");
  check(sql(`select attention_steps::text from public.applications where id = '${draft}'`) === "{}", "jumping never marks a step Needs attention");

  // 5. Save and continue later → come-back message
  await clickButton("Save and continue later");
  check(await waitFor(() => evaluate("!!document.querySelector('dialog[open]')"), "dialog"), "Save and continue later opens the saved dialog");
  const dlg = await evaluate("document.querySelector('dialog[open]')?.innerText ?? ''");
  const paragraphs = UI.saving.saveLaterBody.filter((p) => typeof p === "string");
  check(
    dlg.includes(UI.saving.saveLaterTitle) && paragraphs.every((p) => dlg.includes(p)) && !dlg.includes("[TBC") && !/Applications close/.test(dlg),
    "dialog: Progress saved, the uiText.saving paragraphs, no closing-date line (decision 53)",
  );
  check(
    (await evaluate("document.querySelector('dialog[open] #saved-body h3')?.innerText.trim()")) === "Please note" &&
      (await evaluate("[...document.querySelectorAll('dialog[open] #saved-body > *')].map(e => e.tagName).join(',')")) === "P,H3,P,P,P",
    "dialog: \"Please note\" as a small heading after the first paragraph",
  );
  await shot("desktop-saved-dialog");
  await clickButton("Close");
  check(await waitFor(() => evaluate("!document.querySelector('dialog[open]')"), "closed"), "dialog closes");

  // 6. Failed save: never blocks, shows Not saved yet, retries
  sql(`create or replace function public._shell_check_fail() returns trigger language plpgsql as $$ begin raise exception 'shell check: simulated save failure'; end $$`);
  sql(`create trigger _shell_check_fail before update on public.applications for each row when (old.id = '${draft}') execute function public._shell_check_fail()`);
  try {
    await clickButton("Next");
    check(await waitFor(async () => (await path()) === "/apply/step/9", "9 despite failure"), "a failed save does not block: Next still moves to step 9");
    check(await waitFor(async () => (await bodyText()).includes(UI.saving.notSaved), "notice"), `"${UI.saving.notSaved}" appears (uiText)`);
    check(draftRow().startsWith("8|"), "nothing saved while the database refuses");
    await shot("desktop-not-saved");
  } finally {
    sql("drop trigger if exists _shell_check_fail on public.applications");
    sql("drop function if exists public._shell_check_fail()");
  }
  check(await waitFor(() => draftRow().startsWith("9|"), "retry saved", 45000), "the retry saves once the database accepts it (last_step = 9)");
  check(await waitFor(async () => !(await bodyText()).includes("Not saved yet"), "notice gone"), "the notice disappears after the retry succeeds");

  // 7. Refresh keeps progress
  await goto(`${BASE}/apply/step/9`);
  await waitFor(async () => (await bodyText()).includes("Step 9 of 11"), "reloaded");
  const t9 = await bodyText();
  check(t9.includes("Step 9 of 11 · Capital Pathways Programme"), "refresh: same step, counter correct");
  check(/\d+% complete/.test(t9) && !t9.includes(" 0% complete"), "refresh: progress kept");

  // 8. save_later_enabled off → button hidden
  sql("update public.programme_settings set save_later_enabled = false");
  try {
    await goto(`${BASE}/apply/step/9`);
    await waitFor(async () => (await bodyText()).includes("Step 9 of 11"), "loaded");
    check(!(await bodyText()).includes("Save and continue later"), "save_later_enabled off: Save and continue later hidden");
  } finally {
    sql("update public.programme_settings set save_later_enabled = true");
  }

  // 9. Draft expired while the page is open (as the 48-hour clean-up would)
  await goto(`${BASE}/apply/step/9`);
  await waitFor(async () => (await bodyText()).includes("Step 9 of 11"), "loaded");
  sql(`delete from public.applications where id = '${draft}'`);
  await clickButton("Next");
  check(await waitFor(async () => (await bodyText()).includes(UI.expired.message), "expired message"), `a save refused because the draft is gone shows "${UI.expired.message}"`);
  check(await evaluate(`[...document.querySelectorAll('a[href="/apply/start"]')].some(a => a.offsetParent && a.innerText.trim() === ${JSON.stringify(UI.expired.button)})`), "with a Start a new application button to /apply/start");
  check(!(await bodyText()).includes("Not saved yet"), "no endless \"Not saved yet\" retrying");
  check((await path()).startsWith("/apply/step/"), "the applicant stays on the page (not bounced to the landing page)");
  await shot("desktop-expired");
  await clickSel('a[href="/apply/start"]');
  check(await waitFor(async () => (await path()) === "/apply/step/1", "new draft step 1"), "Start a new application opens step 1 of a new draft");
  const fresh = newestDraft();
  check(UUID.test(fresh) && fresh !== draft, "a new draft was created");
  draft = fresh;

  // 10. Mobile (390 px)
  await viewport(390, 844, true);
  await goto(`${BASE}/apply/step/4/star`);
  await waitFor(async () => (await bodyText()).includes("Step 4 of 11"), "mobile loaded");
  check(!(await visible("aside")), "mobile: side panel hidden");
  check(await visible('button[aria-controls="mobile-steps-dialog"]'), "mobile: All steps button");
  check(await evaluate(`[...document.querySelectorAll('button[aria-label="Back"]')].some(b => b.offsetParent && b.innerText.trim() === '')`), "mobile: Back is an icon with aria-label=\"Back\"");
  await shot("mobile-category");
  await pointers("mobile your story");

  // The step list (decision 37): a modal dialog over a dark, slightly blurred backdrop, with a transition.
  const isOpen = () => evaluate("document.getElementById('mobile-steps-dialog')?.open === true");
  await clickButton("All steps");
  check(await waitFor(isOpen, "open"), "mobile: All steps opens the step list");
  check(await waitFor(() => visible("#mobile-steps"), "visible"), "mobile: the step list is shown");
  await sleep(400); // the slide-in
  const drawer = await evaluate(`(() => {
    const d = document.getElementById('mobile-steps-dialog'), b = getComputedStyle(d, '::backdrop');
    return { modal: d.matches(':modal'), bg: b.backgroundColor, blur: b.backdropFilter, slide: getComputedStyle(d).transitionDuration, left: Math.round(d.getBoundingClientRect().left) };
  })()`);
  check(drawer.modal, "mobile: the step list is modal (the page behind is inert)");
  check(drawer.bg === "rgba(53, 53, 53, 0.6)" && drawer.blur === "blur(3px)", `mobile: dark, slightly blurred backdrop (${drawer.bg}, ${drawer.blur})`);
  check(drawer.slide.split(", ").every((d) => d === "0.25s") && drawer.left === 0, `mobile: it slides in from the left with a transition (${drawer.slide})`);
  check(await evaluate("[...document.querySelectorAll('#mobile-steps button')].some(b => b.innerText.trim() === 'Close' && b.offsetParent)"), "mobile: the list has a Close button");
  await shot("mobile-steps-open");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  check(await waitFor(async () => !(await isOpen()), "escape"), "mobile: Escape closes the step list");
  check(await waitFor(() => evaluate("document.activeElement?.getAttribute('aria-controls') === 'mobile-steps-dialog'"), "focus back", 3000), "mobile: focus goes back to All steps");
  await clickButton("All steps");
  await waitFor(isOpen, "reopen");
  await sleep(400);
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: 380, y: 400, button: "left", clickCount: 1 });
  check(await waitFor(async () => !(await isOpen()), "backdrop click"), "mobile: a click on the backdrop closes the step list");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const reduced = await evaluate("getComputedStyle(document.getElementById('mobile-steps-dialog')).transitionDuration");
  await send("Emulation.setEmulatedMedia", { features: [] });
  check(reduced.split(", ").every((d) => d === "0s"), `mobile: no transition with prefers-reduced-motion (${reduced})`);
  await clickButton("All steps");
  await waitFor(isOpen, "open again");
  await clickSel('#mobile-steps a[href="/apply/step/5"]');
  check(await waitFor(async () => (await path()) === "/apply/step/5", "5"), `mobile: choosing a step opens it (${await path()})`);
  check(await waitFor(async () => !(await isOpen()) && !(await visible("#mobile-steps")), "closed"), "mobile: the list closes after choosing");

  check(consoleErrors.length === 0, `no errors in the browser console${consoleErrors.length ? `: ${consoleErrors[0]}` : ""}`);
  check(dialogs.length === 0, `no unexpected browser dialogs${dialogs.length ? `: ${dialogs.join("; ")}` : ""}`);
} catch (e) {
  check(false, `script error: ${e.message}`);
} finally {
  deleteDraftsSince(started);
  await page.close();
}
finish();
