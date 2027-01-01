/* Checks the whole account service against a local copy: node accounts/test.mjs <wrangler dev address> <path to its log>. Start it from accounts/ with
     npx wrangler dev --local --test-scheduled --var DEV:http://localhost:8800 --var GRP:http://localhost:8802 > log */
import { readFileSync } from "node:fs"; import http from "node:http"; import assert from "node:assert/strict";
const [, , BASE, LOG] = process.argv, O = "http://localhost:8800", wait = (ms) => new Promise((r) => setTimeout(r, ms)); let jar = "", ip = 1;
async function call(method, path, body, o = {}) {
  const r = await fetch(BASE + path, { method, headers: { Origin: O, "CF-Connecting-IP": `10.0.0.${ip++ % 250}`, ...(jar ? { Cookie: jar } : {}), ...(o.headers || {}) }, body: body && JSON.stringify(body) });
  const c = r.headers.get("set-cookie"); if (c && !o.keep) { assert.match(c, /Secure; HttpOnly; SameSite=Strict/); jar = c.split(";")[0].endsWith("=") ? "" : c.split(";")[0]; } return { s: r.status, h: r.headers, b: await r.json().catch(() => null) };
}
const mails = () => { const t = readFileSync(LOG, "utf8"); return [...t.matchAll(/(?:^|\s)(\/\S+\.txt)/g)].map((m) => readFileSync(m[1], "utf8")); };
const next = async (n) => { for (let i = 0; i < 40; i++) { const m = mails(); if (m.length > n) return m.at(-1); await wait(100); } throw new Error("no email came"); };
const token = (m) => (m.match(/#enter=([0-9a-f]{64})/) || [])[1];
const heard = []; let up = true; const grp = http.createServer((q, r) => { let t = ""; q.on("data", (d) => t += d).on("end", async () => { const id = new URLSearchParams(t).get("id"); if (up) heard.push(await (await fetch(`${BASE}/grp/${id}`)).json()); r.end(JSON.stringify(up ? { ok: true, goaliezone: true } : { ok: false })); }); }).listen(8802);
const cron = async () => { heard.length = 0; await fetch(`${BASE}/__scheduled`); await wait(300); return [...heard]; };
const run = async (name, f) => { await f(); console.log("ok", name); };
const A = `a${Date.now()}@example.com`;
try {
  await run("other sites are refused", async () => { assert.equal((await call("GET", "/me", null, { headers: { Origin: "https://evil.example" } })).s, 403); assert.equal((await call("POST", "/join", { email: A }, { headers: { Origin: "https://goaliezone.tv.evil.example" } })).s, 403); });
  await run("bad emails are refused", async () => { for (const e of ["", "x", "a@b", "a b@c.com", "a@b.com\nBcc: c@d.com", "=x@b.com", null, { a: 1 }]) assert.equal((await call("POST", "/join", { email: e })).s, 400, String(e)); });
  let n = mails().length, t;
  await run("signing in without an account gets the same answer and a Join email", async () => { const r = await call("POST", "/sign-in", { email: A }); assert.deepEqual(r.b, { ok: true }); const m = await next(n); assert.ok(m.includes("#sign-up")); assert.equal(token(m), undefined); });
  await run("joining emails a link, and no account exists yet", async () => { n = mails().length; assert.deepEqual((await call("POST", "/join", { email: ` ${A.toUpperCase()} `, journal: true, team: "DAL" })).b, { ok: true }); t = token(await next(n)); assert.ok(t); assert.equal((await call("GET", "/me")).b.member, null); });
  await run("the link signs in once, even when opened twice at the same moment", async () => { const r = await Promise.all([1, 2, 3].map(() => call("POST", "/enter", { token: t }))); assert.deepEqual(r.map((x) => x.s).sort(), [200, 410, 410]); const w = r.find((x) => x.s === 200).b; assert.equal(w.fresh, true); assert.deepEqual(w.member, { email: A, name: "Tendy", no: "30", team: "DAL", jersey: "DAL", frame: "deck", news: false, journal: true }); });
  await run("made-up links are refused", async () => { for (const x of ["", "0".repeat(64), null, { $: 1 }]) assert.equal((await call("POST", "/enter", { token: x })).s, 410); });
  await run("changes are saved and cleaned", async () => { const r = await call("POST", "/me", { name: "<b>Bobby Tables the 3rd", no: "3x1999", jersey: "ZZZ", team: "STL", news: "yes", email: "new@x.com", id: "1" }); assert.deepEqual(r.b.member, { email: A, name: "bBobby Tables", no: "31", team: "STL", jersey: null, frame: "deck", news: false, journal: true }); assert.deepEqual((await call("GET", "/me")).b.member, r.b.member); });
  await run("the GRP hears once, with the newest details", async () => { const h = (await cron()).filter((x) => x.email === A); assert.equal(h.length, 1); assert.equal(h[0]?.team, "STL"); assert.equal(h[0].journal, true); assert.equal((await cron()).length, 0); });
  await run("the GRP being down loses nothing", async () => { await call("POST", "/me", { news: true }); up = false; await cron(); up = true; assert.equal((await cron())[0].news, true); });
  await run("the download holds everything", async () => { const r = await call("GET", "/me/data"); assert.equal(r.b.email, A); assert.ok(r.b.joined && r.b["account id"]); });
  await run("joining again with the same email only signs in", async () => { n = mails().length; await call("POST", "/join", { email: A, news: false, team: "BOS" }); const r = await call("POST", "/enter", { token: token(await next(n)) }); assert.equal(r.b.fresh, false); assert.equal(r.b.member.team, "STL"); assert.equal(r.b.member.news, true); });
  await run("a fourth email in 15 minutes is not sent, with the same answer", async () => { n = mails().length; assert.deepEqual((await call("POST", "/sign-in", { email: A })).b, { ok: true }); await wait(700); assert.equal(mails().length, n); });
  await run("signing out ends that sign-in for good", async () => { const old = jar; await call("POST", "/sign-out", {}); assert.equal(jar, ""); jar = old; assert.equal((await call("POST", "/me", { name: "x" }, { keep: true })).s, 401); jar = ""; });
  const B = `b${Date.now()}@example.com`; const into = async () => { n = mails().length; await call("POST", "/join", { email: B }); return call("POST", "/enter", { token: token(await next(n)) }); };
  await run("deleting removes the account and its other links, and tells the GRP", async () => { await into(); await cron(); n = mails().length; await call("POST", "/sign-in", { email: B }); const spare = token(await next(n)); assert.equal((await call("POST", "/delete", { grp: true })).s, 200); assert.equal((await call("GET", "/me")).b.member, null); assert.equal((await call("POST", "/enter", { token: spare })).s, 410); const h = await cron(); assert.equal(h[0].gone, true); assert.equal(h[0].grp, true); assert.equal(h[0].email, B); });
  await run("the same email can join again as a new member", async () => { assert.equal((await into()).b.fresh, true); });
  await run("more than 10 tries a minute from one connection are refused", async () => { const s = []; for (let i = 0; i < 14; i++) s.push((await call("POST", "/enter", { token: "x" }, { headers: { "CF-Connecting-IP": "9.9.9.9" } })).s); assert.ok(s.slice(0, 10).every((x) => x === 410)); assert.ok(s.includes(429)); });
  console.log("all passed");
} finally { grp.close(); }
