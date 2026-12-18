// End-to-end test of Start application (PRD 5.7) against a running app and
// the LOCAL Supabase stack. Acts like a browser without JavaScript: loads
// /apply/start, posts its form, keeps cookies. Prints PASS/FAIL lines and
// exits 1 on any failure.
//
// Usage (app running on BASE_URL against local Supabase):
//   node test/e2e/start_application.mjs
//   BASE_URL=http://localhost:3000 DB_CONTAINER=supabase_db_gs100 node test/e2e/start_application.mjs
//
// It changes programme_settings.save_later_enabled during the run and puts
// it back afterwards, and deletes the users and drafts it created.
// Never point it at a shared or production database.
import { execFileSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DB_CONTAINER = process.env.DB_CONTAINER ?? "supabase_db_gs100";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};

const sql = (query) =>
  execFileSync("docker", ["exec", DB_CONTAINER, "psql", "-U", "postgres", "-tAc", query], { encoding: "utf8" }).trim();

const uuidOrThrow = (id) => {
  if (!UUID.test(id ?? "")) throw new Error(`not a uuid: ${id}`);
  return id;
};
const draftsOf = (userId) =>
  sql(`select id from public.applications where owner_id = '${uuidOrThrow(userId)}' and status = 'draft'`)
    .split("\n")
    .filter(Boolean);

const decodeEntities = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** A cookie jar and the two things a visitor does: open a page, press Start. */
class Visitor {
  jar = new Map();

  cookieHeader() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  store(res) {
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1);
      const expired = !value || attrs.some((a) => /^\s*max-age=0\s*$/i.test(a));
      if (expired) this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }

  async get(path) {
    const res = await fetch(BASE + path, { headers: { cookie: this.cookieHeader() }, redirect: "manual" });
    this.store(res);
    return res;
  }

  /** Load /apply/start and submit its form, as a browser without JavaScript would. */
  async pressStart() {
    const page = await this.get("/apply/start");
    const html = await page.text();
    const form = new FormData();
    for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?\s*\/?>/g)) {
      form.append(decodeEntities(m[1]), decodeEntities(m[2] ?? ""));
    }
    const res = await fetch(BASE + "/apply/start", {
      method: "POST",
      body: form,
      headers: { cookie: this.cookieHeader(), origin: BASE },
      redirect: "manual",
    });
    this.store(res);
    return { status: res.status, location: res.headers.get("location") ?? "", body: await res.text() };
  }

  /** The Supabase user id in the session cookie (possibly split into chunks). */
  userId() {
    const index = (k) => Number(k.match(/\.(\d+)$/)?.[1] ?? -1);
    const names = [...this.jar.keys()].filter((k) => /^sb-.+-auth-token(\.\d+)?$/.test(k)).sort((a, b) => index(a) - index(b));
    if (names.length === 0) return null;
    let raw = decodeURIComponent(names.map((k) => this.jar.get(k)).join(""));
    if (raw.startsWith("base64-")) raw = Buffer.from(raw.slice(7), "base64url").toString("utf8");
    return JSON.parse(raw).user?.id ?? null;
  }
}

const opened = (r, path) => r.status === 303 && new URL(r.location, BASE).pathname === path;

const original = sql("select save_later_enabled from public.programme_settings");
const users = new Set();

try {
  sql("update public.programme_settings set save_later_enabled = true");

  // 1. First visit: new session, new draft, step 1.
  const v = new Visitor();
  const first = await v.pressStart();
  const user1 = v.userId();
  if (user1) users.add(user1);
  check(opened(first, "/apply/step/1"), `Start application opens a new draft at step 1 (got ${first.status} ${first.location})`);
  check(UUID.test(user1 ?? ""), "an anonymous session was created");
  const drafts1 = user1 ? draftsOf(user1) : [];
  check(drafts1.length === 1, "one draft for the new session");

  // 2. Start application again: same session, same draft.
  const second = await v.pressStart();
  check(opened(second, "/apply/step/1"), "Start application twice opens the draft again");
  check(v.userId() === user1, "same session after the second press");
  check(JSON.stringify(draftsOf(user1)) === JSON.stringify(drafts1), "same draft, still only one");

  // 3. Refresh the step page: the session is kept.
  const refresh = await v.get("/apply/step/1");
  const refreshBody = await refresh.text();
  // The shell's step heading for step 1 (Part A title from form-content.json).
  const showsStep1 = refreshBody.includes("About your business") && refreshBody.includes("Part A · Not scored");
  check(refresh.status === 200 && showsStep1, `refreshing the step page keeps the draft open (got ${refresh.status})`);
  check(v.userId() === user1, "refresh keeps the session");

  // 4. Where the applicant left off.
  sql(`update public.applications set last_step = 4 where id = '${uuidOrThrow(drafts1[0])}'`);
  const resumed = await v.pressStart();
  check(opened(resumed, "/apply/step/4"), `return visit opens the step the applicant left off at (got ${resumed.location})`);

  // 5. save_later_enabled off: a return visit starts fresh.
  sql("update public.programme_settings set save_later_enabled = false");
  const fresh = await v.pressStart();
  const user2 = v.userId();
  if (user2) users.add(user2);
  check(opened(fresh, "/apply/step/1"), `with save_later_enabled off, a return visit starts at step 1 (got ${fresh.location})`);
  check(UUID.test(user2 ?? "") && user2 !== user1, "with save_later_enabled off, a new session replaces the old one");
  const drafts2 = user2 ? draftsOf(user2) : [];
  check(drafts2.length === 1 && drafts2[0] !== drafts1[0], "the fresh session has its own new draft");
  check(draftsOf(user1).length === 1, "the old draft is left for the 48-hour clean-up");
} finally {
  sql(`update public.programme_settings set save_later_enabled = ${original === "t" ? "true" : "false"}`);
  for (const id of users) {
    sql(`delete from public.applications where owner_id = '${uuidOrThrow(id)}'`);
    sql(`delete from auth.users where id = '${uuidOrThrow(id)}'`);
  }
}

console.log(failures === 0 ? "== all passed" : `== ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
