// Browser check of the application shell (step 6, PRD 4.2, 5.1, 5.7, 8)
// against a running app and the LOCAL Supabase stack. Drives headless Edge
// (or Chrome) over the DevTools protocol, so it needs no test framework.
// Prints PASS/FAIL lines and exits 1 on any failure.
//
// Usage (from the repo, app running on BASE_URL against local Supabase):
//   node test/e2e/shell_check.mjs
// Optional env: BASE_URL (http://localhost:3000), DB_CONTAINER
// (supabase_db_gs100), EDGE_PATH (browser executable), SCREENSHOT_DIR
// (test/e2e/screenshots, git-ignored).
//
// While it runs it briefly: adds a trigger that refuses saves (failed-save
// check), switches save_later_enabled off, and deletes its own draft
// (expired-draft check). It puts everything back and deletes the drafts and
// users it created. Never point it at a shared or production database.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DB_CONTAINER = process.env.DB_CONTAINER ?? "supabase_db_gs100";
const OUT = process.env.SCREENSHOT_DIR ?? fileURLToPath(new URL("./screenshots/", import.meta.url));
const PORT = 9333;

const BROWSERS = [
  process.env.EDGE_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const BROWSER = BROWSERS.find((p) => existsSync(p));
if (!BROWSER) {
  console.log("FAIL  no Edge or Chrome found; set EDGE_PATH");
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) =>
  execFileSync("docker", ["exec", DB_CONTAINER, "psql", "-U", "postgres", "-tAc", q], { encoding: "utf8" }).trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};

const profile = mkdtempSync(join(tmpdir(), "gs100-shell-"));
const browser = spawn(BROWSER, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--disable-gpu",
  // Headless pages can drop to visibilityState "hidden", which stops
  // requestAnimationFrame: React then never reveals streamed Suspense
  // content and the page looks blank. Keep the page treated as visible.
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "--disable-background-timer-throttling",
  "about:blank",
]);

let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    wsUrl = list.find((t) => t.type === "page")?.webSocketDebuggerUrl;
  } catch {}
  if (!wsUrl) await sleep(300);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let nextId = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0]);
  }
  if (m.method === "Runtime.exceptionThrown") consoleErrors.push(m.params.exceptionDetails.text);
  // A dialog (e.g. "Leave site?" while a save is pending) would freeze the
  // page: record it and accept it so the run can continue.
  if (m.method === "Page.javascriptDialogOpening") {
    dialogs.push(`${m.params.type}: ${m.params.message}`);
    ws.send(JSON.stringify({ id: ++nextId, method: "Page.handleJavaScriptDialog", params: { accept: true } }));
  }
};
const dialogs = [];
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++nextId;
    pending.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
const waitFor = async (fn, label, ms = 30000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      if (await fn()) return true;
    } catch {}
    await sleep(250);
  }
  console.log(`      (timed out waiting for: ${label})`);
  return false;
};
const path = () => evaluate("location.pathname");
const bodyText = () => evaluate("document.body.innerText");
const visible = (sel) =>
  evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})].some(e => e.offsetParent !== null)`);
const clickSel = (sel) =>
  evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => x.offsetParent !== null); if (!e) return false; e.click(); return true; })()`);
const clickButton = (label) =>
  evaluate(`(() => { const e = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.innerText).trim() === ${JSON.stringify(label)} && b.offsetParent !== null); if (!e) return false; e.click(); return true; })()`);
const shot = async (name) => {
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.data, "base64"));
};
const viewport = (width, height, mobile = false) =>
  send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
const goto = async (url) => {
  await send("Page.bringToFront");
  await send("Page.navigate", { url });
  await waitFor(() => evaluate("document.readyState === 'complete'"), `load ${url}`);
};

const started = sql("select now()");
const newestDraft = () =>
  sql(`select id from public.applications where status = 'draft' and created_at > '${started}' order by created_at desc limit 1`);
let draft = null;
const draftRow = () => sql(`select last_step || '|' || visited_steps::text from public.applications where id = '${draft}'`);

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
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
  failures++;
  console.log(`FAIL  script error: ${e.message}`);
} finally {
  // Delete every draft (and its owner) this run created; nothing older.
  const rows = sql(`select id || '|' || owner_id from public.applications where status = 'draft' and created_at > '${started}'`);
  for (const row of rows.split("\n").filter(Boolean)) {
    const [app, owner] = row.split("|");
    if (UUID.test(app)) sql(`delete from public.applications where id = '${app}'`);
    if (UUID.test(owner)) sql(`delete from auth.users where id = '${owner}' and not exists (select 1 from public.applications where owner_id = '${owner}')`);
  }
  ws.close();
  browser.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}
console.log(failures === 0 ? "== all passed" : `== ${failures} failed`);
console.log(`(screenshots in ${OUT})`);
process.exit(failures ? 1 : 0);
