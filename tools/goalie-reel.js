/* Short videos of winning goalies (Goldy, 2027-01-01: "a short animated graphic of a winning goalie's shot chart that I can share ... a few random winning goalies each night, not every game").
   It opens the real GoalieZone page and films its own Share picture, shot by shot, so the look always matches the site.
     node tools/goalie-reel.js <folder for the videos> [how many, 3] [post or story] [a goalie's last name, to choose one]
   Who: random winners of the night the NHL's feed is on, among goalies who played the whole win and saved more than expected. Needs playwright and ffmpeg.
   Run it after the night's last final and before noon Eastern, when the NHL's feed moves on. */
const { chromium } = require("playwright"), { spawn, execFile } = require("child_process"), http = require("http"), fs = require("fs"), path = require("path");
const [, , OUT, COUNT = "3", SIZE = "post", ONLY = ""] = process.argv, ROOT = path.join(__dirname, ".."), FPS = 30, EARLY = 6 * 36e5, NOW = Date.now() + (+process.env.REEL_HOURS || 0) * 36e5, RELAY = "https://live-goalie-zone.goalieresearch.workers.dev";
const KIND = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const serve = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split("?")[0]))); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": KIND[path.extname(f)] || "text/plain" }); r.end(e ? "" : b); }); });

// the page turns to the new day at 8:00 AM Eastern, so a morning run sets its clock back to the night before. REEL_HOURS moves the clock, for testing
const eastern = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(t).reduce((o, x) => ({ ...o, [x.type]: x.value }), {});
const day = (t) => { const e = eastern(t); return `${e.year}-${e.month}-${e.day}`; }, hour = +eastern(NOW).hour, NIGHT = hour < 12 ? day(NOW - 12 * 36e5) : day(NOW), SHIFT = NOW - Date.now() - (hour >= 8 && hour < 12 ? EARLY : 0);

// runs in the page: who won, and how one frame looks
function inPage() {
  const W = ZONE_WORDS, full = (g) => g.sa >= 15 && g.up > 0;
  window.REEL = {
    winners: () => ZONE_NOW().games.filter((n) => W.done(n.g)).flatMap((n) => { const t = n.g.as > n.g.hs ? n.away : n.home, mine = n.all.filter((g) => g.team === t); return mine.length === 1 && full(mine[0]) ? [{ id: n.id, goalie: mine[0].id, name: mine[0].name, team: t, sv: mine[0].sv, sa: mine[0].sa, up: +mine[0].up.toFixed(1) }] : []; }),
    async plan(id, who, relay) {
      const n = ZONE_NOW().games.find((x) => x.id === id), g = n.all.find((x) => x.id === who), goals = LIVE_READ.game(await (await fetch(`${relay}/game/${id}`)).json()).goals, gap = Math.max(.13, Math.min(.3, 6.6 / g.s.length));
      const at = g.s.map((_, i) => .9 + i * gap), over = at[at.length - 1] + 1.1; Object.assign(REEL, { n, g, goals, at, over }); return Math.ceil((over + 2.6) * 30);
    },
    async frame(i, size) {
      const { n, g, goals, at, over } = REEL, t = i / 30, done = t >= over, fly = [], s = [];
      g.s.forEach((x, k) => { const p = (t - at[k]) / .65; if (p < 0) return; s.push(x); if (!done && p < 2.5 && x.x != null) fly.push({ s: x, p }); });
      const hit = g.s.filter((x, k) => t >= at[k] + .65), last = hit[hit.length - 1] || { s: 0, p: 1 }, xs = hit.filter((x) => x.xg != null), x = xs.reduce((a, z) => a + z.xg, 0), ga = hit.filter((z) => z.goal).length, left = Math.max(0, (last.p > 3 ? 3900 : last.p * 1200) - last.s);
      const now = done ? n.g : { ...n.g, state: "LIVE", break: false, period: last.p, type: last.p > 3 ? "OT" : "REG", clock: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, as: goals.filter((z) => !z.home && z.s <= last.s).length, hs: goals.filter((z) => z.home && z.s <= last.s).length };
      const d = { ...ZONE_NOW(), kind: "goalie", title: g.ga ? "Win" : "Shutout Win", n: { ...n, g: now, fly }, goalie: done ? g : { ...g, s, sa: hit.length, ga, sv: hit.length - ga, x, up: x - xs.filter((z) => z.goal).length } };
      return (await ZONE_PICTURE(d, size)).toDataURL("image/jpeg", .95);
    },
  };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise((r) => serve.listen(0, "127.0.0.1", r)); const url = `http://localhost:${serve.address().port}/nhl/index.html`, b = await chromium.launch();
  const open = async () => {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.route(/^https:/, (r) => { const u = r.request().url(); if (!u.startsWith(RELAY)) return r.abort(); execFile("curl", ["-sf", "-m", "20", "-H", "Origin: https://goaliezone.tv", u], { maxBuffer: 5e7 }, (e, o) => (e ? r.abort() : r.fulfill({ headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: o }))); });
    await p.addInitScript((ms) => { const D = Date, now = () => D.now() + ms; window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [now()])); } static now() { return now(); } }; }, SHIFT);
    await p.goto(url); await p.waitForFunction(() => window.ZONE_PICTURE && window.ZONE_NOW && ZONE_NOW().games.some((n) => n.shots.length), null, { timeout: 40000 }).catch(() => { throw new Error(`no finished games found for ${NIGHT}`); }); await p.evaluate(`(${inPage})()`); return p;
  };
  try {
    const first = await open(), all = await first.evaluate(() => REEL.winners()), pool = ONLY ? all.filter((w) => w.name.toLowerCase().endsWith(ONLY.toLowerCase())) : all.map((w) => [Math.random(), w]).sort((x, y) => x[0] - y[0]).map((x) => x[1]).slice(0, +COUNT), stamp = await first.evaluate(() => ZONE_NOW().stamp);
    if (stamp !== NIGHT) throw new Error(`the page shows ${stamp}, not ${NIGHT}: there were no games that night, or it's too late in the day`);
    console.log(`${stamp}: ${all.length} winners to choose from`);
    await Promise.all(pool.map(async (w, i) => {
      const p = i ? await open() : first, frames = await p.evaluate(([a, c, r]) => REEL.plan(a, c, r), [w.id, w.goalie, RELAY]), file = path.join(OUT, `${stamp}-${w.name.split(" ").pop().toLowerCase()}-${SIZE}.mp4`);
      const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "medium", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] }), end = new Promise((r, x) => ff.on("close", (c) => (c ? x(new Error("ffmpeg " + c)) : r())));
      if (process.env.REEL_DRY) { ff.stdin.end(); ff.kill(); end.catch(() => {}); console.log(JSON.stringify(w)); return; }
      for (let f = 0; f < frames; f++) { const d = Buffer.from((await p.evaluate(([k, s]) => REEL.frame(k, s), [f, SIZE])).split(",")[1], "base64"); if (!ff.stdin.write(d)) await new Promise((r) => ff.stdin.once("drain", r)); }
      ff.stdin.end(); await end; console.log(JSON.stringify({ file, seconds: +(frames / FPS).toFixed(1), ...w }));
    }));
  } finally { await b.close(); serve.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
