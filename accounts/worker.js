/* GoalieZone accounts (Goldy, 2027-01-01). No passwords: an emailed link signs you in, once, within 15 minutes.
   GoalieZone keeps its own members (D1, binding DB). The GRP gets a one-way copy and can never change an account here, so GoalieZone can leave with its members any time.
     POST /join     {email, news, journal, team}   emails a link; the account is made only when the link is opened
     POST /sign-in  {email}                        emails a link
     POST /enter    {token}                        the link: signs in, and makes the account when it came from /join
     GET  /me   POST /me {name, no, team, jersey, news, journal}   GET /me/data
     POST /sign-out   POST /delete {grp}
     GET  /grp/<id>   for the GRP script only: one waiting change, under an ID nobody can guess
   Links and sign-ins are stored as hashes, so a copy of the database signs nobody in. /join and /sign-in always give the same answer: nobody can test who has an account. */
const SITES = ["https://goaliezone.tv", "https://www.goaliezone.tv"], MIN = 60e3, DAY = 864e5, LINK = 15 * MIN, STAY = 90 * DAY, PER_EMAIL = 3, PER_DAY = 1000;
const TEAMS = "ANA BOS BUF CAR CBJ CGY CHI COL DAL DET EDM FLA LAK MIN MTL NJD NSH NYI NYR OTT PHI PIT SEA SJS STL TBL TOR UTA VAN VGK WPG WSH".split(" ");
const TABLES = [
  "CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, no TEXT NOT NULL, team TEXT, jersey TEXT, frame TEXT NOT NULL, news INTEGER NOT NULL, journal INTEGER NOT NULL, joined INTEGER NOT NULL, source TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS links (hash TEXT PRIMARY KEY, email TEXT NOT NULL, made INTEGER NOT NULL, ends INTEGER NOT NULL, join_with TEXT)",
  "CREATE INDEX IF NOT EXISTS links_email ON links (email, made)",
  "CREATE INDEX IF NOT EXISTS links_made ON links (made)",
  "CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, member TEXT NOT NULL, ends INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS sessions_member ON sessions (member)",
  "CREATE TABLE IF NOT EXISTS outbox (member TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, made INTEGER NOT NULL, gone TEXT)",   // one row per member: what the GRP hasn't heard yet
];
let ready;
const tables = (env) => (ready ||= env.DB.batch(TABLES.map((t) => env.DB.prepare(t))).catch((e) => { ready = null; throw e; }));
const sql = (env, text, ...v) => env.DB.prepare(text).bind(...v);

const secret = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
class Bad extends Error { constructor(status, why) { super(why); this.status = status; } }
const email = (x) => { const e = String(x ?? "").trim().toLowerCase(); if (e.length > 200 || !/^[a-z0-9][a-z0-9._%+'-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e)) throw new Bad(400, "email"); return e; };
const team = (x) => (TEAMS.includes(x) ? x : null);
const view = (m) => ({ email: m.email, name: m.name, no: m.no, team: m.team, jersey: m.jersey, frame: m.frame, news: !!m.news, journal: !!m.journal });
const cookie = (v, age) => `__Host-gz=${v}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;
const waiting = (env, member, gone = null) => sql(env, "INSERT OR REPLACE INTO outbox (member, id, made, gone) VALUES (?, ?, ?, ?)", member, secret(), Date.now(), gone);

async function who(req, env) {
  const t = (req.headers.get("Cookie") || "").match(/(?:^|;\s*)__Host-gz=([0-9a-f]{64})(?:;|$)/); if (!t) return null;
  const h = await hash(t[1]), m = await sql(env, "SELECT m.*, s.ends FROM sessions s JOIN members m ON m.id = s.member WHERE s.hash = ? AND s.ends > ?", h, Date.now()).first();
  return m && { ...m, token: t[1], session: h };
}
const must = async (req, env) => { const m = await who(req, env); if (!m) throw new Bad(401, "signed-out"); return m; };

/* ---------- emails ---------- */
const letter = (title, text, button, url, small) => `<!doctype html><html><body style="margin:0;background:#04080b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#04080b"><tr><td align="center" style="padding:44px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;font-family:Arial,Helvetica,sans-serif;color:#f3f8f8"><tr><td style="font-size:22px;font-weight:bold;letter-spacing:1px">GOALIE<span style="color:#5ff0c8">ZONE</span></td></tr>
<tr><td style="padding:30px 0 10px;font-size:28px;font-weight:bold">${title}</td></tr><tr><td style="font-size:17px;line-height:1.5;color:#c6d2d5">${text}</td></tr>
<tr><td style="padding:26px 0"><a href="${url}" style="display:inline-block;background:#5ff0c8;color:#03110d;font-size:17px;font-weight:bold;text-decoration:none;padding:15px 28px">${button}</a></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#a3b4ba">${small}</td></tr></table></td></tr></table></body></html>`;
async function mail(env, site, to, kind, token) {
  const url = token ? `${site}/#enter=${token}` : `${site}/#sign-up`, ignore = "If you didn't ask for this, you can ignore it. Nothing will change.";
  const [subject, title, text, button, small] = {
    join: ["Open your GoalieZone Vault", "Your Vault is ready", "Open it with the button below. It works once, for the next 15 minutes.", "Open My Vault", `By joining, you confirm you're 13 or older. ${ignore}`],
    in: ["Your GoalieZone sign-in link", "Welcome back", "Sign in with the button below. It works once, for the next 15 minutes.", "Sign In", ignore],
    none: ["Your GoalieZone sign-in", "No account yet", "Someone asked to sign in with this email, but it doesn't have a GoalieZone account yet. Joining is free.", "Join for Free", ignore],
  }[kind];
  await env.EMAIL.send({ to, from: { email: "hello@goaliezone.tv", name: "GoalieZone" }, subject, html: letter(title, text, button, url, small), text: `${title}\n\n${text}\n\n${button}: ${url}\n\n${small}` });
}
async function link(env, ctx, site, to, join) {
  const now = Date.now(), n = await sql(env, "SELECT (SELECT COUNT(*) FROM links WHERE email = ? AND made > ?) AS mine, (SELECT COUNT(*) FROM links WHERE made > ?) AS all_", to, now - LINK, now - DAY).first();
  if (n.all_ >= PER_DAY) { console.error("daily email limit reached"); throw new Bad(503, "busy"); }
  if (n.mine >= PER_EMAIL) return;   // the same answer as always, and no fourth email
  const token = secret(), has = await sql(env, "SELECT 1 FROM members WHERE email = ?", to).first(), kind = has ? "in" : join ? "join" : "none";
  await sql(env, "INSERT INTO links (hash, email, made, ends, join_with) VALUES (?, ?, ?, ?, ?)", await hash(token), to, now, kind === "none" ? 0 : now + LINK, kind === "join" ? JSON.stringify(join) : null).run();
  ctx.waitUntil(mail(env, site, to, kind, kind === "none" ? "" : token).catch((e) => console.error("email not sent:", e.message)));   // after the answer, so its speed gives nothing away
}

/* ---------- what the page can ask ---------- */
const ROUTES = {
  async "POST /join"(req, env, ctx, b, site) { const to = email(b.email); await link(env, ctx, site, to, { news: !!b.news, journal: !!b.journal, team: team(b.team) }); return { ok: true }; },
  async "POST /sign-in"(req, env, ctx, b, site) { await link(env, ctx, site, email(b.email)); return { ok: true }; },
  async "POST /enter"(req, env, ctx, b) {
    const now = Date.now(), l = /^[0-9a-f]{64}$/.test(b.token) && await sql(env, "UPDATE links SET ends = 0 WHERE hash = ? AND ends > ? RETURNING email, join_with", await hash(b.token), now).first();
    if (!l) throw new Bad(410, "old-link");
    let fresh = false;
    if (l.join_with) {
      const j = JSON.parse(l.join_with), id = crypto.randomUUID();
      const r = await sql(env, "INSERT INTO members (id, email, name, no, team, jersey, frame, news, journal, joined, source) VALUES (?, ?, 'Tendy', '30', ?, ?, 'deck', ?, ?, ?, 'goaliezone.tv') ON CONFLICT (email) DO NOTHING", id, l.email, j.team, j.team, +j.news, +j.journal, now).run();
      if (r.meta.changes) { fresh = true; await waiting(env, id).run(); }
    }
    const m = await sql(env, "SELECT * FROM members WHERE email = ?", l.email).first(); if (!m) throw new Bad(410, "old-link");
    const t = secret(); await sql(env, "INSERT INTO sessions (hash, member, ends) VALUES (?, ?, ?)", await hash(t), m.id, now + STAY).run();
    return { body: { ok: true, fresh, member: view(m) }, cookie: cookie(t, STAY / 1e3) };
  },
  async "GET /me"(req, env) {
    const m = await who(req, env); if (!m) return { body: { ok: true, member: null }, cookie: cookie("", 0) };
    if (m.ends > Date.now() + STAY - 7 * DAY) return { ok: true, member: view(m) };
    await sql(env, "UPDATE sessions SET ends = ? WHERE hash = ?", Date.now() + STAY, m.session).run();   // anyone who keeps coming back stays signed in
    return { body: { ok: true, member: view(m) }, cookie: cookie(m.token, STAY / 1e3) };
  },
  async "POST /me"(req, env, ctx, b) {
    const m = await must(req, env), x = { ...m };
    if ("name" in b) x.name = String(b.name ?? "").replace(/[\p{C}<>]/gu, "").trim().slice(0, 14).trim();
    if ("no" in b) x.no = String(b.no ?? "").replace(/\D/g, "").slice(0, 2);
    for (const k of ["team", "jersey"]) if (k in b) x[k] = team(b[k]);
    for (const k of ["news", "journal"]) if (k in b) x[k] = +(b[k] === true);
    await env.DB.batch([sql(env, "UPDATE members SET name = ?, no = ?, team = ?, jersey = ?, news = ?, journal = ? WHERE id = ?", x.name, x.no, x.team, x.jersey, x.news, x.journal, m.id), waiting(env, m.id)]);
    return { ok: true, member: view(x) };
  },
  async "GET /me/data"(req, env) { const m = await must(req, env); return { "What this is": "Everything GoalieZone keeps about your account", ...view(m), "account id": m.id, joined: new Date(m.joined).toISOString(), "signed up at": m.source }; },
  async "POST /sign-out"(req, env) { const m = await who(req, env); if (m) await sql(env, "DELETE FROM sessions WHERE hash = ?", m.session).run(); return { body: { ok: true }, cookie: cookie("", 0) }; },
  async "POST /delete"(req, env, ctx, b) {
    const m = await must(req, env);
    await env.DB.batch([sql(env, "DELETE FROM sessions WHERE member = ?", m.id), sql(env, "DELETE FROM links WHERE email = ?", m.email), sql(env, "DELETE FROM members WHERE id = ?", m.id),
      waiting(env, m.id, JSON.stringify({ email: m.email, grp: b.grp === true }))]);   // kept only until the GRP has heard, then it goes too
    return { body: { ok: true }, cookie: cookie("", 0) };
  },
};

/* ---------- the GRP's copy. We hand the GRP script an ID, and it asks this address what that ID says, so nobody else can make it believe anything ---------- */
async function told(env, id) {
  const o = await sql(env, "SELECT * FROM outbox WHERE id = ?", id).first(); if (!o) throw new Bad(404, "nothing");
  if (o.gone) return { member: o.member, gone: true, ...JSON.parse(o.gone) };
  const m = await sql(env, "SELECT * FROM members WHERE id = ?", o.member).first(); if (!m) throw new Bad(404, "nothing");
  return { member: m.id, email: m.email, name: m.name, team: m.team || "", joined: new Date(m.joined).toISOString(), source: m.source, news: !!m.news, journal: !!m.journal };
}
async function tell(env) {
  const { results } = await sql(env, "SELECT member, id FROM outbox ORDER BY made LIMIT 20").all(); let missed = 0;
  for (const o of results) {
    const r = await fetch(env.GRP, { method: "POST", body: new URLSearchParams({ action: "goaliezone", id: o.id }), signal: AbortSignal.timeout(30e3) }).then((x) => x.json()).catch(() => null);
    if (r && r.ok && r.goaliezone) await sql(env, "DELETE FROM outbox WHERE id = ?", o.id).run();   // a change made in the meantime has a new ID, so it stays
    else { await sql(env, "UPDATE outbox SET made = ? WHERE id = ?", Date.now(), o.id).run(); if (++missed > 2) break; }   // to the back of the line
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), origin = req.headers.get("Origin"), site = [...SITES, env.DEV].includes(origin) && origin, head = { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
    if (site) Object.assign(head, { "Access-Control-Allow-Origin": site, "Access-Control-Allow-Credentials": "true" });
    const say = (o, status = 200, c) => new Response(JSON.stringify(o), { status, headers: c ? { ...head, "Set-Cookie": c } : head });
    try {
      const grp = url.pathname.match(/^\/grp\/([0-9a-f]{64})$/); if (grp && req.method === "GET") { await tables(env); return say(await told(env, grp[1])); }
      if (!site) return say({ ok: false, error: "site" }, 403);   // only our own pages, which also stops other sites from acting for a member
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...head, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
      const key = `${req.method} ${url.pathname}`, run = Object.hasOwn(ROUTES, key) && ROUTES[key]; if (!run) return say({ ok: false, error: "nothing" }, 404);
      if (["POST /join", "POST /sign-in", "POST /enter"].includes(key) && !(await env.LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") || "local" })).success) throw new Bad(429, "slow");
      let b = {}; if (req.method === "POST") { const t = await req.text(); if (t.length > 4000) throw new Bad(413, "size"); try { b = JSON.parse(t || "{}"); } catch (e) { throw new Bad(400, "json"); } if (!b || typeof b !== "object") throw new Bad(400, "json"); }
      await tables(env); const r = await run(req, env, ctx, b, site); return r.body ? say(r.body, 200, r.cookie) : say(r);
    } catch (e) { if (e instanceof Bad) return say({ ok: false, error: e.message }, e.status); console.error(e.stack || e); return say({ ok: false, error: "failed" }, 500); }
  },
  async scheduled(c, env) {
    await tables(env); const now = Date.now();
    await env.DB.batch([sql(env, "DELETE FROM links WHERE made < ?", now - DAY), sql(env, "DELETE FROM sessions WHERE ends < ?", now)]);
    await tell(env);
  },
};
