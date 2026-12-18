// Shared harness for the browser checks in test/e2e: drives headless Edge (or
// Chrome) over the DevTools protocol with Node's built-in WebSocket, so no
// test framework is needed. Also: PASS/FAIL reporting, psql against the
// LOCAL Supabase database, and clean-up of the drafts a run created.
//
// Env: BASE_URL (http://localhost:3000), DB_CONTAINER (supabase_db_gs100),
// EDGE_PATH (browser executable), SCREENSHOT_DIR (test/e2e/screenshots,
// git-ignored). Never point these checks at a shared or production database.
//
// Run one check at a time: each deletes every draft created since it
// started (deleteDraftsSince), which includes a parallel run's draft.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DB_CONTAINER = process.env.DB_CONTAINER ?? "supabase_db_gs100";
export const OUT = process.env.SCREENSHOT_DIR ?? fileURLToPath(new URL("../screenshots/", import.meta.url));
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const sql = (q) =>
  execFileSync("docker", ["exec", DB_CONTAINER, "psql", "-U", "postgres", "-tAc", q], { encoding: "utf8" }).trim();

let failures = 0;
export const check = (ok, label) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};
export const fail = (label) => check(false, label);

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

/** Launch the browser and connect to its page. */
export async function openBrowser({ port = 9333 } = {}) {
  const exe = BROWSERS.find((p) => existsSync(p));
  if (!exe) {
    console.log("FAIL  no Edge or Chrome found; set EDGE_PATH");
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "gs100-e2e-"));
  const proc = spawn(exe, [
    "--headless=new",
    `--remote-debugging-port=${port}`,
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
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = list.find((t) => t.type === "page")?.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(300);
  }
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => (ws.onopen = r));

  let nextId = 0;
  const pending = new Map();
  const consoleErrors = [];
  const dialogs = [];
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

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });

  const page = {
    send,
    evaluate,
    waitFor,
    consoleErrors,
    dialogs,
    path: () => evaluate("location.pathname"),
    bodyText: () => evaluate("document.body.innerText"),
    visible: (sel) =>
      evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})].some(e => e.offsetParent !== null)`),
    clickSel: (sel) =>
      evaluate(
        `(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => x.offsetParent !== null); if (!e) return false; e.click(); return true; })()`,
      ),
    clickButton: (label) =>
      evaluate(
        `(() => { const e = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.innerText).trim() === ${JSON.stringify(label)} && b.offsetParent !== null); if (!e) return false; e.click(); return true; })()`,
      ),
    /** Click a label (option card) by its exact text, without the required marker " *" (decision 52). */
    clickLabel: (text) =>
      evaluate(
        `(() => { const e = [...document.querySelectorAll('label')].find(l => l.innerText.replace(/\\u00a0\\*$/, '').trim() === ${JSON.stringify(text)} && l.offsetParent !== null); if (!e) return false; e.click(); return true; })()`,
      ),
    /** Type into an input, select or textarea the way React sees it (focus, value, input event, blur). */
    fill: (id, value) =>
      evaluate(`(() => {
        const el = document.getElementById(${JSON.stringify(id)});
        if (!el) return false;
        el.focus();
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
        Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
        el.blur();
        return true;
      })()`),
    activeId: () => evaluate("document.activeElement?.id ?? ''"),
    /** Choose files in an <input type=file> (as the file picker would). */
    setFiles: async (selector, paths) => {
      const { root } = await send("DOM.getDocument", { depth: 0 });
      const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector });
      if (!nodeId) return false;
      await send("DOM.setFileInputFiles", { nodeId, files: paths });
      return true;
    },
    shot: async (name) => {
      const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
      writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.data, "base64"));
    },
    viewport: (width, height, mobile = false) =>
      send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile }),
    goto: async (url) => {
      await send("Page.bringToFront");
      await send("Page.navigate", { url });
      await waitFor(() => evaluate("document.readyState === 'complete'"), `load ${url}`);
      // Server HTML shows before React attaches its handlers; a click before
      // then does nothing. Wait until the page's buttons are hydrated.
      await waitFor(
        () =>
          evaluate(
            "[...document.querySelectorAll('main button, main a')].some(b => Object.keys(b).some(k => k.startsWith('__reactProps')))",
          ),
        `hydrated ${url}`,
        20000,
      );
    },
    close: async () => {
      ws.close();
      proc.kill();
      await sleep(500);
      try {
        rmSync(profile, { recursive: true, force: true });
      } catch {}
    },
  };
  return page;
}

/** Time a run started, from the database clock. */
export const dbNow = () => sql("select now()");

/** The newest draft created since `since`. */
export const newestDraft = (since) =>
  sql(`select id from public.applications where status = 'draft' and created_at > '${since}' order by created_at desc limit 1`);

/** Delete every draft (and its owner) created since `since`; nothing older. */
export function deleteDraftsSince(since) {
  const rows = sql(`select id || '|' || owner_id from public.applications where status = 'draft' and created_at > '${since}'`);
  for (const row of rows.split("\n").filter(Boolean)) {
    const [app, owner] = row.split("|");
    if (UUID.test(app)) sql(`delete from public.applications where id = '${app}'`);
    if (UUID.test(owner)) {
      sql(`delete from auth.users where id = '${owner}' and not exists (select 1 from public.applications where owner_id = '${owner}')`);
    }
  }
}

/** Valid answers for steps 1 and 2 (form-content.json codes), as SQL SET clauses. */
export const VALID_A_AND_B_SQL = `
  a_business_name = 'Test Business Ltd', a_company_number = '01234567', a_website = 'example.org',
  a_year_founded = 2015, a_sector = 'other', a_employees_fte = 20,
  a_turnover_last12 = 1000000, a_turnover_prev12 = 900000, a_description = 'A test business.',
  a_contact_name = 'Test Person', a_contact_role = 'Director', a_contact_email = 'test@example.org',
  a_contact_phone = '01234 567890', a_eligible = true,
  b1_risks = '{none_identified}', b3_complaint = 'no'`;

/** docs/form-content.json, the full source (spectrum and review anchors included). */
export const FORM = JSON.parse(readFileSync(new URL("../../../docs/form-content.json", import.meta.url), "utf8"));

/**
 * Valid facts and figures for a category, as the figures column stores
 * them: totals 10, "of whom" 5, percentages 50, both columns.
 */
export function validFigures(code) {
  const rows = FORM.categories.find((c) => c.code === code).subSteps.find((s) => s.key === "facts").fields;
  return Object.fromEntries(rows.map((r) => [r.code, Object.fromEntries(r.columns.map((col) => [col, r.type === "percentage" ? 50 : r.lte ? 5 : 10]))]));
}

/**
 * Text that must never reach the browser while the applicant answers:
 * spectrum level labels and the reviewers' anchors (decision 9, PRD 4.4).
 */
export const FORBIDDEN = (() => {
  const anchors = [];
  (function collect(v) {
    if (typeof v === "string") anchors.push(v);
    else if (v && typeof v === "object") Object.values(v).forEach(collect);
  })(FORM.reviewAnchors.criteria);
  return ["Gender Negative", "Gender Strategic", ...FORM.spectrum.levels.map((l) => l.label), ...anchors.filter((s) => s.length > 3)];
})();

/** Checks every script file the page loaded, and its inline scripts, for FORBIDDEN text. */
export async function checkNoLeaks(page, where) {
  const { scripts, found } = await page.evaluate(`(async () => {
    const forbidden = ${JSON.stringify(FORBIDDEN)};
    const srcs = [...new Set([...document.scripts].map(s => s.src).filter(Boolean).concat(performance.getEntriesByType('resource').map(r => r.name).filter(n => /\\.js(\\?|$)/.test(n))))];
    const texts = await Promise.all(srcs.map(s => fetch(s).then(r => r.text()).catch(() => '')));
    texts.push(...[...document.scripts].filter(s => !s.src).map(s => s.textContent));
    return { scripts: srcs.length, found: [...new Set(forbidden.filter(f => texts.some(t => t.includes(f))))] };
  })()`);
  check(
    scripts > 0 && found.length === 0,
    `${where}: no spectrum labels or review anchors in the browser scripts (${scripts} files)${found.length ? `; found: ${found.join(" | ")}` : ""}`,
  );
}

/** Print the summary and exit 1 on any failure. */
export function finish() {
  console.log(failures === 0 ? "== all passed" : `== ${failures} failed`);
  console.log(`(screenshots in ${OUT})`);
  process.exit(failures ? 1 : 0);
}
