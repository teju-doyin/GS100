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
  check,
  dbNow,
  deleteDraftsSince,
  finish,
  newestDraft as newestSince,
  openBrowser,
  sql,
  VALID_A_AND_B_SQL,
  validFigures,
} from "./lib/browser.mjs";

const page = await openBrowser();
const { evaluate, waitFor, path, bodyText, visible, clickSel, clickButton, shot, viewport, goto, consoleErrors, dialogs } = page;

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

  // Steps 1 and 2 answered (their forms are checked by steps_1_2_check.mjs).
  sql(`update public.applications set ${VALID_A_AND_B_SQL} where id = '${draft}'`);
  // C1's facts answered too, so Next moves through its sub-steps (categories_check.mjs checks the forms).
  sql(`insert into public.application_categories (application_id, category, figures) values ('${draft}', 'C1', '${JSON.stringify(validFigures("C1"))}')`);
  await goto(`${BASE}/apply/step/1`);
  check(await waitFor(async () => (await evaluate("document.getElementById('a_business_name')?.value")) === "Test Business Ltd", "saved answers shown"), "a resumed draft shows its saved answers");

  // 2. Next: saves silently, updates last_step, moves on
  await clickButton("Next");
  check(await waitFor(async () => (await path()) === "/apply/step/2", "step 2"), "Next moves to step 2");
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
  check(dlg.includes("Progress saved") && dlg.includes("[TBC"), "dialog: Progress saved + [TBC] come-back message");
  await shot("desktop-saved-dialog");
  await clickButton("Close");
  check(await waitFor(() => evaluate("!document.querySelector('dialog[open]')"), "closed"), "dialog closes");

  // 6. Failed save: never blocks, shows Not saved yet, retries
  sql(`create or replace function public._shell_check_fail() returns trigger language plpgsql as $$ begin raise exception 'shell check: simulated save failure'; end $$`);
  sql(`create trigger _shell_check_fail before update on public.applications for each row when (old.id = '${draft}') execute function public._shell_check_fail()`);
  try {
    await clickButton("Next");
    check(await waitFor(async () => (await path()) === "/apply/step/9", "9 despite failure"), "a failed save does not block: Next still moves to step 9");
    check(await waitFor(async () => (await bodyText()).includes("Not saved yet"), "notice"), "\"Not saved yet\" [TBC] notice appears");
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
  check(await waitFor(async () => (await bodyText()).includes("[TBC: Your draft has expired]"), "expired message"), "a save refused because the draft is gone shows \"[TBC: Your draft has expired]\"");
  check(await evaluate(`[...document.querySelectorAll('a[href="/apply/start"]')].some(a => a.offsetParent && a.innerText.trim() === 'Start a new application')`), "with a Start a new application button to /apply/start");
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
  check(await visible('button[aria-controls="mobile-steps"]'), "mobile: All steps button");
  check(await evaluate(`[...document.querySelectorAll('button[aria-label="Back"]')].some(b => b.offsetParent && b.innerText.trim() === '')`), "mobile: Back is an icon with aria-label=\"Back\"");
  await shot("mobile-category");
  await clickButton("All steps");
  check(await waitFor(() => visible("#mobile-steps"), "open"), "mobile: All steps opens the step list");
  check(await evaluate("[...document.querySelectorAll('button')].some(b => b.innerText.trim() === 'Close' && b.offsetParent)"), "mobile: button reads Close while open");
  await shot("mobile-steps-open");
  await clickSel('#mobile-steps a[href="/apply/step/5"]');
  check(await waitFor(async () => (await path()) === "/apply/step/5", "5"), "mobile: choosing a step opens it and closes the list");
  check(!(await visible("#mobile-steps")), "mobile: list closed after choosing");

  check(consoleErrors.length === 0, `no errors in the browser console${consoleErrors.length ? `: ${consoleErrors[0]}` : ""}`);
  check(dialogs.length === 0, `no unexpected browser dialogs${dialogs.length ? `: ${dialogs.join("; ")}` : ""}`);
} catch (e) {
  check(false, `script error: ${e.message}`);
} finally {
  deleteDraftsSince(started);
  await page.close();
}
finish();
