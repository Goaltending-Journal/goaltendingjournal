/* Share (Goldy, 2026-12-31: "on ALL of the rink views and overlays ... especially showing their frames is important here so the customization is apparent").
   Every Share button draws what is on screen as one finished picture inside the visitor's own frame: a game from either camera, a picked shot, a goalie's night with the headshot (the jersey when there is none),
   a starting matchup, a big moment or the whole night. It is drawn in the browser, so nothing is uploaded. zone.js says what is on screen (ZONE_NOW) and how it is worded (ZONE_WORDS),
   zone-rink.js draws the ice and the frame. Depth Charts, Goalie Radar, Scoring Maps and the Season Oracle say what they show through GZ_SHARE in their own page (zone-tools.js). Sizes: Post 4:5, Story 9:16 (the frame stays clear of the app's own buttons), Wide 16:9. */
(() => { const begin = () => {
  const root = document.getElementById("zone"), box = document.getElementById("znShare"), send = document.getElementById("znSend"), A = ZONE_ARENA, W = ZONE_WORDS, SV = "#5ff0c8", GA = "#ff3b34", BAD = "#ff7168", FOG = "#a3b4ba", BIG = 'Zone, "Arial Narrow", sans-serif', HUD = "Rajdhani, system-ui, sans-serif";
  // [width, height, the page inside the frame: x, y, width, height, and the frame's size]
  const SIZES = { post: ["Post", 1080, 1350, 72, 100, 936, 1188, .92], story: ["Story", 1080, 1920, 72, 270, 936, 1330, .92], wide: ["Wide", 1600, 900, 74, 82, 1452, 772, .78] };
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; c.size = [w, h]; return c; }, load = (svg) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = "data:image/svg+xml," + encodeURIComponent(svg); });
  const up = (s) => String(s).toUpperCase(), color = (v) => ({ pos: SV, neg: BAD })[W.tone(v)] || "#fff";
  let c, tw = 0;
  // words: one line that shrinks to fit its room
  const say = (t, x, y, size, o = {}) => { const put = (s) => { c.font = `${o.w || 700} ${s}px ${o.hud ? HUD : BIG}`; }; put(size); tw = c.measureText(t).width; if (o.max && tw > o.max) { put(size * o.max / tw); tw = o.max; } c.textAlign = o.a || "left"; c.textBaseline = "alphabetic"; c.fillStyle = o.k || "#fff"; c.fillText(t, x, y); return tw; };
  const label = (t, x, y, size, o = {}) => say(t, x, y, size, { hud: 1, w: 600, k: FOG, ...o });
  const bar = (x, y, w, k, t = 3) => { c.fillStyle = k; c.fillRect(x, y, w, t); };

  // the jersey: the site's own drawing, with the name and number set here because a picture can't reach the page's fonts
  async function jersey(g, x, y, w) {
    const d = new DOMParser().parseFromString(GRP_JERSEY.jersey(g.kit || W.kit(g.team), g.no, g.name || " "), "text/html"), s = d.querySelector("svg"), words = [...s.querySelectorAll("text")].map((t) => { t.remove(); return t; }); s.setAttribute("xmlns", "http://www.w3.org/2000/svg"); s.setAttribute("width", 1280); s.setAttribute("height", 940); s.querySelectorAll(".ol").forEach((p) => { p.setAttribute("fill", "none"); p.setAttribute("stroke", "#ffffff66"); p.setAttribute("stroke-width", ".6"); });
    const pic = await load(new XMLSerializer().serializeToString(s)), k = w / 64, h = w * 47 / 64; if (!pic) return h;
    c.save(); c.shadowColor = "#000b"; c.shadowBlur = 5 * k; c.shadowOffsetY = 2 * k; c.drawImage(pic, x, y, w, h); c.restore();
    c.save(); c.translate(x + 2 * k, y - k); c.scale(k, k); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
    for (const t of words) { const nb = t.classList.contains("nb"), stroke = t.getAttribute("stroke"); c.font = `700 ${nb ? t.getAttribute("font-size") : 18.5}px ${BIG}`; if ("letterSpacing" in c) c.letterSpacing = nb ? ".25px" : "0px"; if (stroke && stroke !== "none") { c.strokeStyle = stroke; c.lineWidth = nb ? .7 : 1.8; c.strokeText(t.textContent, 30, +t.getAttribute("y")); } c.fillStyle = t.getAttribute("fill"); c.fillText(t.textContent, 30, +t.getAttribute("y")); }
    c.restore(); return h;
  }
  // the goalie's headshot where the jersey would stand, soft at the shoulders. A page can't save the NHL's own copy into a picture, so it comes through the relay (/mug); no answer: the jersey
  const mugs = new Map(), mug = (g) => { const src = W.mug && W.mug(g); if (!src) return null; if (!mugs.has(src)) mugs.set(src, fetch(src, { signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.blob() : null)).then((b) => b && createImageBitmap(b)).catch(() => null)); return mugs.get(src); };
  async function head_(g, x, y, w) {
    const pic = await mug(g), h = w * 47 / 64, s = w * 1.06; if (!pic) return jersey(g, x, y, w);
    const o = canvas(Math.round(s), Math.round(s)), z = o.getContext("2d"), m = z.createLinearGradient(0, 0, 0, s); z.imageSmoothingQuality = "high"; z.drawImage(pic, 0, 0, s, s); m.addColorStop(.6, "#000"); m.addColorStop(.98, "#0000"); z.globalCompositeOperation = "destination-in"; z.fillStyle = m; z.fillRect(0, 0, s, s);
    c.drawImage(o, x + (w - s) / 2, y + h - s * .97); return h;
  }
  // a rink from one of the cameras, filling a box; at: where the picture sits in the box. Edges melt into the dark
  async function rink(cam, n, shots, x, y, w, h, [px, py, pw], key, fade = true) {
    const ar = { feed: 16 / 9, over: .8, tile: 900 / 504, plan: A.sheet.plan }[cam], ph = pw / ar, bg = canvas(1, 1), ICE = "#b9ccd4", home = W.paint(n.home); await A.dress(bg, cam, { a: cam === "over" ? "" : ICE, b: ICE, home });
    const o = canvas(Math.round(w), Math.round(h)), z = o.getContext("2d"), ice = canvas(1, 1); ice.size = [Math.round(pw), Math.round(ph)]; if (bg.width > 1) z.drawImage(bg, px, py, pw, ph); if (shots.length) z.drawImage(A.ice(ice, cam, { calm: true }).still(shots, A.tones(W.paint(n.away), home), key), px, py, pw, ph);
    if (fade) { z.globalCompositeOperation = "destination-in"; const g = z.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0000"); g.addColorStop(.1, "#000"); g.addColorStop(.86, "#000"); g.addColorStop(1, "#0000"); z.fillStyle = g; z.fillRect(0, 0, w, h); if (cam !== "tile") { const m = cam === "feed" ? .06 : .025, e = z.createLinearGradient(0, 0, w, 0); e.addColorStop(0, "#0000"); e.addColorStop(m, "#000"); e.addColorStop(1 - m, "#000"); e.addColorStop(1, "#0000"); z.fillStyle = e; z.fillRect(0, 0, w, h); } }
    c.drawImage(o, x, y);
  }
  const cover = (w, h, ar, zoom = 1, dy = 0) => { const pw = Math.max(w, h * ar) * zoom, ph = pw / ar; return [(w - pw) / 2, (h - ph) / 2 + dy * ph, pw]; };
  // the TV camera: the whole sheet, standing on the foot of its box
  const feed = (n, shots, x, y, w, h, key, zoom = 1.08) => { const pw = w * zoom, ph = pw * 9 / 16; return rink("feed", n, shots, x, y, w, h, [(w - pw) / 2, h - ph * .84, pw], key); };
  const sides = (n, shots, i) => shots.filter((s) => (s.home ? 1 : 0) === i);
  // straight down on both ends, side by side
  async function ends(n, shots, x, y, w, h, key) { const g = 12, a = (w - g) / 2; for (const i of [0, 1]) { await rink("over", n, sides(n, shots, i), x + i * (a + g), y, a, h, cover(a, h, .8), key, false); bar(x + i * (a + g), y, a, W.col(i ? n.home : n.away)); } }

  /* ---------- the pieces ---------- */
  const score = (n, cx, y, s) => {   // CBJ 3 | 2nd 0:50 | 1 MTL
    const [a, b] = [n.g.as, n.g.hs], st = up(W.status(n.g)), m = c.measureText.bind(c); c.font = `600 ${s * .3}px ${HUD}`; const half = Math.max(m(st).width / 2 + s * .28, s * .8);
    [[n.away, a, -1], [n.home, b, 1]].forEach(([t, v, d]) => { say(String(v), cx + d * (half + s * .3), y, s, { a: "center" }); const w = say(t, cx + d * (half + s * .8), y - s * .04, s * .62, { a: d < 0 ? "right" : "left", k: "#dfe8ea" }); bar(cx + d * (half + s * .8) - (d < 0 ? w : 0), y + s * .14, w, W.col(t), s * .05); }); label(st, cx, y - s * .22, s * .3, { a: "center", k: W.on(n.g) ? SV : FOG });
  };
  const line = (g, n, x, y, w, h) => {   // the goalie's night: a tick a shot, taller for a better chance
    const end = Math.max(3600, ...n.shots.map((s) => s.s + 1)); bar(x, y + h, w, "#ffffff50", 1.5); [1200, 2400, 3600].filter((p) => p < end).forEach((p) => { c.fillStyle = "#ffffff80"; c.fillRect(x + p / end * w, y + h - 6, 1.5, 7); });
    g.s.forEach((s) => { const t = Math.max(5, Math.min(1, (s.xg ?? .02) / .45) * h); c.fillStyle = s.goal ? GA : SV; c.fillRect(x + s.s / end * w - (s.goal ? 2.5 : 1.5), y + h - t, s.goal ? 5 : 3, t); });
  };
  const stat = (v, t, x, y, s, o = {}) => { say(String(v), x, y, s, { a: "center", ...o }); label(t, x, y + s * .5, s * (o.t || .36), { a: "center", max: o.max }); };
  async function goalie(g, n, x, y, w, s) {   // one goalie of a game: jersey, name and three numbers; s: the jersey's width
    const cx = x + w / 2, h = await head_(g, cx - s / 2, y, s); let v = y + h + s * .25; say(up(g.name ? W.short(g.name) : W.kit(g.team).name), cx, v, s * .21, { a: "center", max: w }); v += s * .31;
    [[g.sv, "Saves"], [W.pct(g.sv, g.sa), "SV%"], W.plain ? [g.ga, "GA"] : [W.sg(g.up), "GSAx", { k: color(g.up) }]].forEach(([a, b, o], i) => stat(a, b, x + w * (i + .5) / 3, v, s * .24, o)); line(g, n, x + w * .03, v + s * .2, w * .94, s * .17);
  }

  /* ---------- the pictures: I is the page inside the frame, below its header ---------- */
  const DRAW = {
    async game(d, I) {
      const { n } = d, pic = d.cam === "over" ? ends : feed;
      if (I.wide) { const o = d.cam === "over", s = o ? 226 : 150, y = I.b - s * 1.66; await (o ? ends(n, n.shots, I.x + 330, I.y, I.w - 660, I.h - 130) : feed(n, n.shots, I.x, I.y - 70, I.w, y - I.y + 118, null, .94)); score(n, I.cx, I.b - 40, 84); await goalie(n.a, n, I.x + 10, y, 300, s); await goalie(n.b, n, I.r - 310, y, 300, s); return; }
      const s = I.tall ? 336 : 262, low = s * 1.62 + 146; await pic(n, n.shots, I.x, I.y, I.w, I.h - low - 10); score(n, I.cx, I.b - low + 78, 92); await goalie(n.a, n, I.x, I.b - s * 1.62 - 16, I.w / 2 - 24, s); await goalie(n.b, n, I.cx + 24, I.b - s * 1.62 - 16, I.w / 2 - 24, s);
    },
    async shot(d, I) {
      const { n, x } = d, g = n.all.find((y) => y.id === x.g), i = x.home ? 1 : 0, who = x.goal ? x.by || W.names(x) : W.names(x), k = x.goal ? BAD : SV, more = `${W.kind(x.t)}, ${W.feet(x)} ft${x.reb ? ", Rebound" : x.cross ? ", Cross-ice" : x.rush ? ", Rush" : ""}`;
      const shown = d.cam === "over" ? sides(n, n.shots, i) : n.shots, pic = (a, b, w, h) => (d.cam === "over" ? rink("over", n, shown, a, b, w, h, cover(w, h, .8), x.key) : feed(n, shown, a, b, w, h, x.key));
      const words = (a, b, w, s) => { say(x.goal ? "GOAL" : "SAVE", a, b, s, { k }); say(up(W.short(who)), a, b + s * .82, s * .74, { max: w }); label(`${x.goal ? `beats ${W.short(W.names(x))}` : x.by ? `on ${W.short(x.by)}` : ""}`, a, b + s * 1.22, s * .32, { max: w, k: "#dfe8ea" }); label(more, a, b + s * 1.58, s * .28, { max: w }); label(`${W.at(x)}, ${n.away} ${n.g.as}, ${n.home} ${n.g.hs}`, a, b + s * 1.9, s * .28, { max: w }); };
      if (I.wide) { const o = d.cam === "over"; await pic(I.x + (o ? 700 : 420), I.y - 30, I.w - (o ? 700 : 420), I.h + (o ? 30 : -100)); if (g) await head_(g, I.x + 10, I.y + 10, 260); words(I.x + 14, I.y + 320, 520, 104); const a = I.r - (o ? 640 : 40); if (x.xg != null) { say(W.chance(x), o ? I.x + 420 : a, o ? I.y + 130 : I.b - 60, 120, { a: o ? "left" : "right" }); label("Chance of a goal", o ? I.x + 424 : a, o ? I.y + 170 : I.b - 20, 30, { a: o ? "left" : "right" }); } return; }
      const m = I.tall ? 1.55 : 1.32, low = 400 * m, s = 104 * m, jw = 290 * Math.min(m, 1.4), J = I.r - 8 - jw / 2, y = I.b - low; await pic(I.x, I.y, I.w, I.h - low); words(I.x + 14, y + s * 1.1, I.w - jw - 50, s); if (g) await head_(g, J - jw / 2, y + 24, jw); if (x.xg == null) return; say(W.chance(x), J, y + jw * .73 + 150 * m, 104 * m, { a: "center" }); label("Chance of a goal", J, y + jw * .73 + 190 * m, 28 * m, { a: "center" });
    },
    async goalie(d, I) {
      const { n, goalie: g } = d, s = (g.s || []).filter((x) => x.x != null), end = g.sa ? `${n.away} ${n.g.as}, ${n.home} ${n.g.hs}, ${W.status(n.g)}` : `${n.away} at ${n.home}`, name = up(g.name ? W.short(g.name) : W.kit(g.team).name), T = d.title && up(d.title);
      if (!s.length) { const w = I.wide ? 440 : 620, y = I.y + (I.h - w * 1.32) / 2; await head_(g, I.cx - w / 2, y, w); if (T) say(T, I.cx, y + w * .92, w * .1, { a: "center", k: SV }); say(name, I.cx, y + w * 1.12, w * .2, { a: "center", max: I.w - 60 }); label(end, I.cx, y + w * 1.22, w * .06, { a: "center" }); return; }
      const nums = [[g.sv, "Saves"], [g.ga, "Goals Against"], ...(W.plain ? [[g.sa, "Shots Against"]] : [[W.pct(g.sv, g.sa), "Save Percentage"], [g.x.toFixed(1), "Expected Goals"], [W.high(g), "High Quality"]])], head = (cx, y, w, size) => { if (T) say(T, cx, y - size, size * .42, { a: "center", k: SV }); say(name, cx, y, size, { a: "center", max: w }); label(end, cx, y + size * .45, size * .33, { a: "center", max: w }); };
      const gsax = (cx, y, size) => { say(W.plain ? W.pct(g.sv, g.sa) : W.sg(g.up), cx, y, size, { a: "center", k: W.plain ? "#fff" : color(g.up) }); label(W.plain ? "Save Percentage" : "Goals Saved Above Expected", cx, y + size * .34, size * .235, { a: "center" }); };
      if (I.wide) {
        const rw = 590, L = I.w - rw - 40, cx = I.x + L / 2; await rink("over", n, s, I.r - rw, I.y - 20, rw, I.h + 20, cover(rw, I.h + 20, .8)); await head_(g, I.x + 20, I.y + 6, 290); head(I.x + 330 + (L - 330) / 2, I.y + (T ? 130 : 110), L - 340, 74); gsax(cx, I.y + 358, 116); nums.forEach(([a, b], i) => stat(a, b, I.x + L * (i + .5) / nums.length, I.y + 490, 56)); line(g, n, I.x + 10, I.b - 90, L - 20, 74); return;
      }
      const rh = I.h - (I.tall ? 660 : 590); await rink("over", n, s, I.x, I.y, I.w, rh, [I.w * .1, rh - I.w * .97, I.w * .8]); const y = I.b - (I.tall ? 640 : 575); await head_(g, I.x + 24, y, 350); const cx = I.x + 400 + (I.w - 400) / 2; head(cx, y + (T ? 116 : 80), I.w - 410, 78); gsax(cx, y + (T ? 262 : 236), 104);
      nums.forEach(([a, b], i) => stat(a, b, I.x + I.w * (i + .5) / nums.length, y + (I.tall ? 420 : 392), 66, { t: .33 })); line(g, n, I.x + 10, I.b - (I.tall ? 130 : 105), I.w - 20, I.tall ? 118 : 92);
    },
    async soon(d, I) {
      const { n } = d, ps = [0, 1].map((i) => { const p = W.start(n.g, i), team = i ? n.home : n.away; return { p, team, g: { team, id: p && p.id, no: p ? W.number(p.id) : "", name: p ? p.name : "" }, s: p && W.season(p.id) }; });
      const one = async ({ p, team, g, s }, cx, y, w) => { const h = await head_(g, cx - w / 2, y, w); say(up(p ? W.short(p.name) : W.kit(team).name), cx, y + h + w * .2, w * .17, { a: "center", max: w * 1.25 }); label(p ? (p.sure ? "Confirmed" : "Expected") : "Not named yet", cx, y + h + w * .31, w * .085, { a: "center", k: p && p.sure ? SV : FOG }); if (s) label(`${s.w}-${s.l}-${s.otl}, ${s.svp.toFixed(3).replace(/^0/, "")}`, cx, y + h + w * .42, w * .085, { a: "center" }); };
      if (I.wide) { await feed(n, [], I.x, I.y - 40, I.w, I.h); c.fillStyle = "#04080a99"; c.fillRect(I.x, I.y - 40, I.w, I.h); await one(ps[0], I.x + 260, I.y + 90, 380); await one(ps[1], I.r - 260, I.y + 90, 380); say(W.clock(n.g.start), I.cx, I.y + 270, 108, { a: "center" }); label(`${n.away} at ${n.home}`, I.cx, I.y + 320, 40, { a: "center" }); return; }
      const rh = I.h - 540; await feed(n, [], I.x, I.y, I.w, rh); say(W.clock(n.g.start), I.cx, I.y + rh + 20, 116, { a: "center" }); label(`${n.away} at ${n.home}`, I.cx, I.y + rh + 68, 40, { a: "center" }); await one(ps[0], I.x + I.w / 4, I.b - 440, 350); await one(ps[1], I.r - I.w / 4, I.b - 440, 350);
    },
    async night(d, I) {
      // every game tonight, as many across as fills the picture best
      const L = d.games, ar = { clean: 2.25, feed: 1.8, over: 1.5 }[d.cam], top_ = I.wide ? 20 : 0, m = [1, 2, 3, 4, 5].filter((k) => k <= L.length).map((k) => { const r = Math.ceil(L.length / k), w = (I.w - 28 * (k - 1)) / k, h = (I.h - top_ - 24 * (r - 1)) / r; return { k, r, w, h, u: Math.min(w, h * ar) }; }).sort((a, b) => b.u - a.u)[0];
      for (const [i, n] of L.entries()) {
        const row = Math.floor(i / m.k), short = row === m.r - 1 && L.length % m.k ? (m.k - L.length % m.k) * (m.w + 28) / 2 : 0, x = I.x + (i % m.k) * (m.w + 28) + short, y = I.y + top_ + row * (m.h + 24), cx = x + m.w / 2, u = Math.min(m.u, 640), h = u / ar, t = y + (m.h - h) / 2, soon = !W.on(n.g) && !W.done(n.g), st = soon ? W.clock(n.g.start) : W.status(n.g), a = cx - u / 2;
        bar(a, t, u * .36, W.col(n.away), 2.5); bar(a + u * .64, t, u * .36, W.col(n.home), 2.5);
        const mid = (y, s) => { say(soon ? st : `${n.g.as}–${n.g.hs}`, cx, y, soon ? s * .62 : s, { a: "center", max: u * .32 }); if (!soon) label(st, cx, y + s * .46, s * .32, { a: "center", k: W.on(n.g) ? SV : FOG, max: u * .3 }); };
        if (d.cam === "clean" || soon) { const j = u * .325; for (const [g, v, team] of [[n.a, 0, n.away], [n.b, 1, n.home]]) { const p = v ? a + u - j : a; const jh = await head_(g, p, t + h * .16, j); say(team, p + j / 2, t + h * .16 + jh + u * .085, u * .068, { a: "center", k: "#dfe8ea" }); } mid(t + h * .5, u * .15); }
        else { const cam = d.cam === "over" ? "plan" : "tile", ph = u / (cam === "plan" ? A.sheet.plan : 900 / 504), top = u * .15; say(n.away, a, t + top * .78, u * .085); say(n.home, a + u, t + top * .78, u * .085, { a: "right" }); say(`${n.g.as}–${n.g.hs}`, cx, t + top * .72, u * .1, { a: "center" }); label(st, cx, t + top * 1.15, u * .045, { a: "center", k: W.on(n.g) ? SV : FOG }); const bh = Math.min(ph, h - top * 1.36); await rink(cam, n, n.shots, a, t + top * 1.36, u, bh, [0, (bh - ph) / 2, u], null, cam === "tile"); }
      }
    },
  };
  /* ---------- the toolkits ---------- */
  const last = GRP_JERSEY.last, melt = (pic, side = .05) => { const z = pic.getContext("2d"), { width: w, height: h } = pic; z.globalCompositeOperation = "destination-in"; for (const [a, b, m, n] of [[0, h, .08, .1], [w, 0, side, side]]) { const g = z.createLinearGradient(0, 0, a, b); g.addColorStop(0, "#0000"); g.addColorStop(m, "#000"); g.addColorStop(1 - n, "#000"); g.addColorStop(1, "#0000"); z.fillStyle = g; z.fillRect(0, 0, w, h); } return pic; };
  const dot = (x, y, r, k) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = k; c.fill(); };
  Object.assign(DRAW, {
    async maps(d, I) {   // Scoring Maps: the 3D rink from where the visitor left it
      const wide = I.wide, top = wide ? 92 : 118, S = I.tall ? 1.2 : 1, low = wide ? 128 : 270 * S, h = Math.round(I.h - low + (wide ? 50 : 20) - top * (wide ? .2 : .55)), y = I.y + top * (wide ? .2 : .55), pic = d.draw(Math.round(I.w), h), at = pic.goal; c.drawImage(melt(pic), I.x, y);
      say(up(d.title), I.x + 4, I.y + (wide ? 62 : 84), wide ? 72 : 92, { max: I.w * (d.goal ? .55 : wide ? .5 : .96) }); label([`${d.season} season`, d.str].filter(Boolean).join(", "), I.x + 4, I.y + (wide ? 102 : 130), wide ? 30 : 36);
      const n = d.types.length;
      if (wide) d.types.forEach((t, i) => { const ty = I.y + 120 + i * 46; c.globalAlpha = t.off ? .35 : 1; dot(I.r - 226, ty - 9, 7, t.color); label(t.name, I.r - 208, ty, 28, { k: "#e5eef0" }); label(t.n, I.r - 4, ty, 28, { a: "right" }); c.globalAlpha = 1; });
      else { let tx = I.x + 10, ty = I.b - low + 52 * S; d.types.forEach((t) => { c.font = `600 28px ${HUD}`; const need = c.measureText(t.name + t.n).width + 28; if (tx + need > I.r) { tx = I.x + 10; ty += 46 * S; } c.globalAlpha = t.off ? .35 : 1; dot(tx, ty - 9, 7, t.color); const w = label(t.name, tx + 18, ty, 28, { k: "#e5eef0" }); label(t.n, tx + 28 + w, ty, 28); c.globalAlpha = 1; tx += need + 38; }); }
      d.nums.forEach(([v, t], i) => stat(v, wide ? t : t.replace("Goals inside", "Inside"), I.x + I.w * (i + .5) / d.nums.length, I.b - (wide ? 44 : 62 * S), wide ? 74 : 72, { k: i === 1 ? GA : "#fff", t: wide ? .38 : .36, max: I.w / 5 - 14 }));
      if (d.goal && at) { const w = 300, x0 = wide ? I.cx - 40 : I.r - w - 4, y0 = I.y + (wide ? 0 : 20), yb = y0 + 62 + (d.goal.length - 1) * 34; say(up(d.goal[0]), x0, y0 + 38, 42, { max: w }); d.goal.slice(1).forEach((t, i) => label(t, x0, y0 + 74 + i * 34, 29, { max: w, k: "#dfe8ea" })); c.strokeStyle = "#ffffffb0"; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, yb); c.lineTo(x0 + 150, yb); c.moveTo(x0, yb); c.lineTo(I.x + at[0], y + at[1]); c.stroke(); dot(I.x + at[0], y + at[1], 6, "#fff"); }
    },
    async oracle(d, I) {   // the Season Oracle: the globe, and the ten best at the stat on screen
      const head = (x, y, w, s) => { say(up(d.title), x, y, s, { max: w }); label(`${d.note}, ${d.season} season`, x, y + s * .62, s * .46, { max: w }); };
      const rows = (x, y, w, h) => d.rows.forEach((r, i) => { const ry = y + h * (i + .68) / 10, s = Math.min(44, h / 10 * .62); label(r.rank, x + 34, ry, s * .8, { a: "right" }); const n = say(GRP_JERSEY.short(r.name, d.rows.map((z) => z.name)), x + 56, ry, s, { max: w - 260 }); label(r.team, x + 70 + n, ry, s * .68); say(r.value, x + w, ry, s, { a: "right", k: r.color }); if (i < 9) bar(x, y + h * (i + 1) / 10, w, "#ffffff1c", 1); });
      if (I.wide) { const s = I.h; c.drawImage(d.draw(s), I.x - 20, I.y + 8); const x = I.x + s + 20; head(x, I.y + 40, I.r - x, 50); rows(x, I.y + 92, I.r - x - 6, I.h - 110); return; }
      const lh = I.tall ? 620 : 500, s = Math.min(I.w, I.h - lh - 90); head(I.x + 4, I.y + 50, I.w - 8, 62); c.drawImage(d.draw(Math.round(s)), I.cx - s / 2, I.y + 92); rows(I.x + 4, I.b - lh, I.w - 8, lh - 10);
    },
    async season(d, I) {   // one goalie in the Season Oracle: every shot faced round the jersey, and where they stand
      const g = { id: d.id, team: d.team, no: W.number(d.id), name: d.name }, ball = async (x, y, s) => { c.drawImage(d.draw(Math.round(s)), x, y); const w = s * .27; await head_(g, x + s / 2 - w / 2, y + s / 2 - w * .37, w); };
      const head = (x, y, w, s) => { say(last(d.name), x, y, s, { max: w }); label(`${W.kit(d.team).name || d.team}, ${d.note}`, x, y + s * .5, s * .36, { max: w }); };
      const key = (cx, y) => { const t = ["Save", "Goal against"]; c.font = `600 26px ${HUD}`; const w = t.map((z) => c.measureText(z).width + 22), all = w[0] + w[1] + 34; dot(cx - all / 2 + 6, y - 8, 6, d.main[1]); label(t[0], cx - all / 2 + 20, y, 26); dot(cx - all / 2 + w[0] + 40, y - 8, 6, "#fff"); label(t[1], cx - all / 2 + w[0] + 54, y, 26); };
      const main = (x, y, w, s) => { const a = say(d.main[0], x, y, s, { k: d.main[1] }); label("Goals Saved Above Average", x + a + 22, y - s * .36, s * .32, { max: w - a - 22, k: "#dfe8ea" }); label(d.main[2], x + a + 22, y, s * .32, { k: d.main[1] }); };
      const two = (x, y, w, s) => d.two.forEach(([v, t, r], i) => { const tx = x + w * i / 3; say(v, tx, y, s); label(t, tx, y + s * .62, s * .5, { max: w / 3 - 12 }); label(r, tx, y + s * 1.14, s * .46, { k: "#dfe8ea" }); });
      const rows = (x, y, w, h) => d.rows.forEach((r, i) => { const ry = y + h * (i + .5) / 6, s = Math.min(34, h / 6 * .46); label(r.name, x, ry, s, { max: w * .58, k: "#dfe8ea" }); say(r.value, x + w * .76, ry, s, { a: "right", k: r.color }); label(r.rank, x + w, ry, s * .84, { a: "right" }); if (r.at) { const by = ry + s * .62; bar(x, by, w, "#ffffff1c", 1); c.globalAlpha = .4; r.at.all.forEach((v) => { c.fillStyle = "#cfe0e2"; c.fillRect(x + v * w - 1, by - 4, 2, 8); }); c.globalAlpha = 1; dot(x + r.at.me * w, by, 7, r.color); } });
      if (I.wide) { const s = I.h - 10; await ball(I.x - 14, I.y - 40, s); key(I.x + s / 2 - 14, I.b - 20); const x = I.x + s + 40, w = I.r - x - 8; head(x, I.y + 44, w, 70); main(x, I.y + 196, w, 92); two(x, I.y + 266, w, 46); rows(x, I.y + 340, w, I.h - 345); return; }
      const s = I.w * .61, rx = I.x + s + 26, rw = I.r - rx, y0 = I.y + (I.tall ? 130 : 104), y = y0 + s + 56; head(I.x + 4, I.y + 76, I.w - 8, 88); await ball(I.x - 14, y0, s); key(I.x + s / 2 - 14, y - 16);
      say(d.main[0], rx, y0 + 100, 116, { k: d.main[1] }); label("Goals Saved Above Average", rx, y0 + 140, 31, { max: rw, k: "#dfe8ea" }); label(d.main[2], rx, y0 + 174, 31, { k: d.main[1] }); d.two.forEach(([v, t, r], i) => { const ty = y0 + 262 + i * 104; say(v, rx, ty, 56); label([t, r].filter(Boolean).join(", "), rx, ty + 34, 28, { max: rw }); });
      rows(I.x + 4, y, I.w - 8, I.b - y - 4);
    },
    async depth(d, I) {   // Depth Charts: the club's goalies from the NHL down, each with the shots they've faced through the season
      const k = W.col(d.team), wide = I.wide, s = wide ? 72 : 92; say(up(d.title), I.x + 4, I.y + (wide ? 62 : 84), s, { max: I.w - 8 }); label(d.note, I.x + 4, I.y + (wide ? 102 : 130), wide ? 30 : 36);
      const x1 = I.x + (wide ? 480 : 430), x2 = I.r - 12, top = I.y + (wide ? 124 : 168), foot = d.pros.length ? 52 : 8, h = Math.min(wide ? 130 : 250, (I.b - top - foot) / d.rows.length), t = Math.min(1, h / 110), X = (v) => x1 + v * (x2 - x1);
      label("Shots faced, last 14 days", x2, top - (wide ? 62 : 46), 26, { a: "right" }); d.months.forEach(([v, m]) => label(m, X(v), top - 8, 24)); const g = c.createLinearGradient(I.x, 0, I.r, 0); g.addColorStop(0, k); g.addColorStop(1, k + "30"); bar(I.x + 4, top, I.w - 8, g, 3);
      for (const [i, r] of d.rows.entries()) {
        const y = top + i * h, jw = Math.min(150, (h - 14) / .735), nx = I.x + 24 + jw, room = x1 - nx - 22, q = r.id && W.season(r.id), size = 44 * Math.max(.72, t); if (i) bar(I.x + 4, y, I.w - 8, "#ffffff1c", 1);
        await jersey(r, I.x + 4, y + (h - jw * .735) / 2, jw); say(GRP_JERSEY.short(r.name, d.rows.map((z) => z.name)), nx, y + h / 2 + 2, size, { max: room }); const a = label(r.league, nx, y + h / 2 + size * .74, size * .62, { k: "#dfe8ea" }); label(r.say ?? (q ? `${q.w}-${q.l}-${q.otl}, ${q.svp.toFixed(3).replace(/^0/, "")}` : ""), nx + a + 10, y + h / 2 + size * .74, size * .62, { max: room - a - 10 });
        const base = y + h - 12, Y = (v) => base - v * (h - 26); bar(x1, base, x2 - x1, "#ffffff2b", 1); if (!r.line) { label("No games yet", x1, y + h / 2 + 8, 26); continue; }
        const { v, g: G } = r.line, ink = c.createLinearGradient(x1, 0, x2, 0); G.forEach((p) => ink.addColorStop(p.x, p.color)); c.beginPath(); v.forEach((z, j) => c[j ? "lineTo" : "moveTo"](X(j / (v.length - 1)), Y(z))); c.strokeStyle = ink; c.lineWidth = 3; c.lineJoin = "round"; c.stroke(); c.lineTo(x2, base); c.lineTo(x1, base); c.globalAlpha = .2; c.fillStyle = ink; c.fill(); c.globalAlpha = 1;
        G.forEach((p) => { const e = wide ? 5 : 4.5; dot(X(p.x), Y(p.y), e, p.color); if (!p.start) dot(X(p.x), Y(p.y), e - 2.5, "#04080a"); });
      }
      if (d.pros.length) { const a = label("Prospects", I.x + 4, I.b - 8, 28, { k: "#fff" }); label(d.pros.map((p) => GRP_JERSEY.short(p, d.pros)).join(", "), I.x + a + 18, I.b - 8, 28, { max: I.w - a - 24 }); }
    },
    async list(d, I) {   // Goalie Radar's lists: as many lines as fit
      const s = I.wide ? 74 : 92; say(up(d.title), I.x + 4, I.y + s * .8, s, { max: I.w }); const top = I.y + s * 1.15, cols = I.wide ? 2 : 1, rh = I.wide ? 84 : 92, per = Math.floor((I.b - top) / rh), L = d.rows.slice(0, per * cols), w = (I.w - 50 * (cols - 1)) / cols, h = Math.min(rh * 1.15, (I.b - top) / Math.min(per, Math.ceil(L.length / cols) || 1));
      for (const [i, r] of L.entries()) { const x = I.x + Math.floor(i / per) * (w + 50), y = top + (i % per) * h; bar(x, y + h - 2, w, "#ffffff1c", 1); await jersey({ ...r, name: " " }, x, y + (h - 68) / 2 - 1, 92); say(GRP_JERSEY.short(r.name, d.rows.map((z) => z.name)), x + 108, y + h / 2 + 2, 36, { max: w - 290 }); label(r.say, x + 108, y + h / 2 + 32, 27, { max: w - 290 }); label(r.end, x + w, y + h / 2 + 10, 30, { a: "right", k: "#dfe8ea" }); }
    },
  });
  // what to share: the toolkit that is open, or the game on the stage
  const look = (big) => { const t = root.dataset.tool; if (!t) return ZONE_NOW(big); const w = document.querySelector("#znTool iframe").contentWindow, f = w && w.GZ_SHARE && w.GZ_SHARE[t], d = f && f(); if (!d) return { kind: "" }; const day = new Date(d.date + "T12:00:00"); return { ...d, tool: t, stamp: d.date, date: day.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) }; };
  let logo = null; const mark = () => logo || (logo = (() => { const s = document.querySelector("#znAll svg").cloneNode(true); s.setAttribute("xmlns", "http://www.w3.org/2000/svg"); const [, , vw, vh] = s.getAttribute("viewBox").split(" "); s.setAttribute("width", 1160); s.setAttribute("height", 1160 * vh / vw); s.setAttribute("fill", "#fff"); s.querySelector(".s").setAttribute("style", "fill:none;stroke:#fff"); s.querySelector(".g").setAttribute("fill", SV); return load(new XMLSerializer().serializeToString(s)); })());

  async function picture(d, size) {
    const [, w, h, x, y, iw, ih, s] = SIZES[size], out = canvas(w, h), wide = size === "wide", pad = wide ? 26 : 30, lw = wide ? 138 : 178, ly = wide ? 22 : 26; await Promise.all([document.fonts.load(`700 60px Zone`), document.fonts.load("600 30px Rajdhani")]).catch(() => {});
    c = out.getContext("2d"); c.fillStyle = "#020405"; c.fillRect(0, 0, w, h); c.fillStyle = "#04080a"; c.fillRect(x, y, iw, ih);
    const top = wide ? 96 : 122, foot = wide ? 44 : 56, I = { x: x + pad, y: y + top, w: iw - 2 * pad, h: ih - top - foot, wide, tall: size === "story" }; Object.assign(I, { r: I.x + I.w, b: I.y + I.h, cx: x + iw / 2 });
    c.save(); c.beginPath(); c.rect(x, y, iw, ih); c.clip(); await DRAW[d.kind](d, I);
    const m = await mark(); if (m) c.drawImage(m, x + pad, y + ly, lw, lw * m.height / m.width); label(d.date, x + iw - pad, y + 26 + lw * .27, wide ? 28 : 34, { a: "right", k: "#dfe8ea" }); say("GOALIEZONE.TV", I.cx, y + ih - (wide ? 16 : 20), wide ? 24 : 30, { a: "center", k: "#dfe8ea" }); if (d.credit) label(d.credit, x + iw - pad, y + ih - (wide ? 17 : 21), wide ? 20 : 24, { a: "right" }); c.restore();
    // the frame, in the favorite team's colors, or the clubs on the ice
    const me = ZONE_MINE, own = me.metal() || (d.tool && d.team && W.paint(d.team)), n = d.n, f = canvas(w, h); await A.frame(f, me.skins[0][0], x, y, iw, ih, s, ...(own ? [own[0], own[0], own[1]] : n ? [W.col(n.away), W.col(n.home)] : [me.neutral, me.neutral])); c.drawImage(f, 0, 0);
    return new Promise((r) => out.toBlob(r, "image/png"));
  }

  /* ---------- the sheet ---------- */
  let now = null, size = "post", file = null, url = "", from = null, turn = 0, line_ = Promise.resolve();
  const q = (s) => box.querySelector(s), can = () => { try { return !!(file && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; } };
  const name = () => `goaliezone-${[now.tool ? `${now.tool}-${(now.name || now.title).split(" ").pop()}` : now.n ? `${now.n.away}-${now.n.home}` : "tonight", now.goalie && now.goalie.name.split(" ").pop(), now.stamp, size].filter(Boolean).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "")}.png`;
  function make() {
    const id = ++turn; file = null; q("figure").innerHTML = "<p>Drawing your picture</p>"; box.querySelectorAll("[data-size]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.size === size)); box.querySelectorAll("[data-do]").forEach((b) => { b.disabled = true; });
    line_ = line_.then(async () => {   // one at a time: they share the pen
      if (id !== turn) return; const b = await picture(now, size).catch((e) => { console.error(e); return null; }); if (id !== turn) return; if (!b) { q("figure p").textContent = "The picture didn't draw. Try again."; return; }
      file = new File([b], name(), { type: "image/png" }); URL.revokeObjectURL(url); url = URL.createObjectURL(b); const i = new Image(); i.alt = "The picture you're sharing"; i.src = url; q("figure").replaceChildren(i); box.querySelectorAll("[data-do]").forEach((x) => { x.disabled = false; x.hidden = x.dataset.do === "share" ? !can() : x.dataset.do === "copy" ? !(navigator.clipboard && window.ClipboardItem) : false; });
    });
  }
  function open(b) {
    now = look(b.dataset.share === "big"); if (!now.kind) return; from = b; if (innerWidth >= 900 && !box.dataset.was) size = "wide"; box.dataset.was = 1;
    box.innerHTML = `<figure></figure><div class="row"><div role="group" aria-label="Size">${Object.entries(SIZES).map(([k, [t]]) => `<button type="button" data-size="${k}">${t}</button>`).join("")}</div><div class="do"><button type="button" data-do="share" hidden>Share</button><button type="button" data-do="save">Save</button><button type="button" data-do="copy" hidden>Copy</button>${ZONE_MINE.team() ? "" : '<button type="button" data-team>Frame colors</button>'}</div></div><button type="button" class="x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    box.hidden = false; make(); q(`[data-size=${size}]`).focus();
  }
  const shut = () => { box.hidden = true; turn++; if (from && document.contains(from)) from.focus(); };
  const flash = (b, t) => { const was = b.textContent; b.textContent = t; setTimeout(() => { b.textContent = was; }, 1600); };
  async function act(b) {
    if (!file) return; const k = b.dataset.do;
    if (k === "save") { const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); return flash(b, "Saved"); }
    try { if (k === "share") await navigator.share({ files: [file] }); else { await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]); flash(b, "Copied"); } } catch (e) { if (e.name !== "AbortError") flash(b, "Try Save"); }
  }
  box.addEventListener("click", (e) => { e.stopPropagation(); const b = e.target.closest("button"); if (!b) { if (e.target === box || e.target.tagName === "FIGURE") shut(); return; } if (b.dataset.size) { size = b.dataset.size; make(); } else if (b.dataset.do) act(b); else if ("team" in b.dataset) { shut(); document.getElementById("znGear").click(); } else shut(); });
  root.addEventListener("click", (e) => { const b = e.target.closest("[data-share]"); if (b) open(b); });
  addEventListener("keydown", (e) => { if (box.hidden) return; if (e.key === "Escape") { e.stopImmediatePropagation(); shut(); } else if (e.key === "Tab") { const l = [...box.querySelectorAll("button:not([hidden]):not(:disabled)")], i = l.indexOf(document.activeElement), to = e.shiftKey ? i - 1 : i + 1; e.preventDefault(); l[(to + l.length) % l.length].focus(); } }, true);
  const seen = () => { const t = root.dataset.tool; send.hidden = !t && !ZONE_NOW().kind; }; new MutationObserver(seen).observe(document.getElementById("znGames"), { childList: true }); new MutationObserver(seen).observe(root, { attributes: true, attributeFilter: ["data-tool"] }); seen();
};
  if (window.ZONE_WORDS) begin(); else document.getElementById("zone").addEventListener("words", begin, { once: true });   // zone.js reads its data first
})();
