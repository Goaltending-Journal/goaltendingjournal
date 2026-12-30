/* The Duel, NHL Goalie Zone's stage (live-tracker.js feeds it): one game's two goalies face off over a full rink drawn in perspective at real NHL size.
   Every shot stands as a column of light, taller the likelier it was to score. A new one flies in; a goal or a huge save takes over the stage.
   Below it: Save of the Night (pick one to see it again) and Heat Check. LIVE_STAGE(box, tools) gives { update(all, how), stop() }. */
window.LIVE_STAGE = (box, { TEAMS, jersey, col, sg, tone, status, ON, DONE, h, pct, open }) => {
  const HUGE = .2, HOLD = 14e3, calm = matchMedia("(prefers-reduced-motion:reduce)"), SAVE = "111,224,192", GOAL = "255,90,79";
  box.innerHTML = `<div class="ls-games" role="group" aria-label="Game on stage"></div><div class="ls-top"><button type="button" class="ls-w a"></button><div class="ls-sc"></div><button type="button" class="ls-w b"></button></div>
    <div class="ls-ice"><canvas role="img" aria-label="Every shot in this game on a full rink"></canvas><div class="ls-say" aria-live="off"></div></div>
    <div class="ls-tug"><span></span><div><i></i></div><span></span><p>Goals Saved Above Expected</p></div>
    <div class="ls-low"><div><h4>Save of the Night</h4><div class="ls-sn"></div></div><div><h4>Heat Check</h4><div class="ls-hc"></div></div><div class="ls-up"><h4>Later Tonight</h4><div></div></div></div>`;
  const q = (s) => box.querySelector(s), cv = q("canvas"), c = cv.getContext("2d"), set = (e, html) => { if (e.lsHtml !== html) { e.innerHTML = html; e.lsHtml = html; } };
  let all = [], on = null, held = false, since = 0, seen = new Map(), fly = [], said = 0, W = 0, H = 0, raf = 0, prev = 0, quick = false, order = [];
  const rgb = (k) => { k = k.length < 5 ? "#" + [...k.slice(1)].map((x) => x + x).join("") : k; return [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16)).join(); };
  const last = (n) => n.split(" ").slice(1).join(" ") || n, when = (x) => { const t = x.s - (x.p - 1) * 1200; return `${["", "1st", "2nd", "3rd"][x.p] || "OT"} ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const flat = (l) => l.flatMap((g) => g.s.map((x) => ({ ...x, who: g }))).sort((a, b) => a.s - b.s), chance = (x) => Math.round(x.xg * 100) + "%";

  /* ---------- the ice, in feet: 200 by 85, corners 28, goal lines 11 out, blue lines 64 from them ---------- */
  // A long lens looking at center ice from 424 feet; it looks down more steeply where there is more height to fill
  let sin = .7, cos = .714; const aim = () => { const a = Math.asin(Math.max(.58, Math.min(.93, 1.8 * H / W))); sin = Math.sin(a); cos = Math.cos(a); };
  const P = (x, y, z = 0) => { const d = 424 + y * cos - z * sin, v = y * sin + z * cos, f = W * 2; return [W / 2 + f * x / d, H * .575 - f * v / d, d]; };
  const path = (pts, close) => { c.beginPath(); pts.forEach((p, i) => { const [x, y] = P(...p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); if (close) c.closePath(); };
  const arc = (x, y, r, a = 0, b = Math.PI * 2, n = 40) => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(a + (b - a) * i / n), y + r * Math.sin(a + (b - a) * i / n)]);
  const Q = Math.PI / 2, BOARD = [...arc(72, 14.5, 28, 0, Q, 14), ...arc(-72, 14.5, 28, Q, 2 * Q, 14), ...arc(-72, -14.5, 28, 2 * Q, 3 * Q, 14), ...arc(72, -14.5, 28, 3 * Q, 4 * Q, 14)];
  const line = (pts, col, w = 1, close) => { path(pts, close); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  function rink(A, B) {
    path(BOARD, true); const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, `rgba(${A},.27)`); g.addColorStop(.36, "#101b1f"); g.addColorStop(.64, "#101b1f"); g.addColorStop(1, `rgba(${B},.27)`); c.fillStyle = "#101b1f"; c.fill(); c.fillStyle = g; c.fill();
    c.save(); c.clip(); const red = "rgba(224,86,78,.75)", blue = "rgba(86,146,232,.85)", k = Math.max(1, W / 900);
    line([[0, -43], [0, 43]], red, 2.4 * k); [-25, 25].forEach((x) => line([[x, -43], [x, 43]], blue, 2.6 * k)); line(arc(0, 0, 15), blue, 1.1 * k, true);
    [-1, 1].forEach((e) => { line([[89 * e, -37], [89 * e, 37]], red, 1.2 * k); line([[89 * e, 11], [100 * e, 14]], red, k); line([[89 * e, -11], [100 * e, -14]], red, k);
      [-22, 22].forEach((y) => { line(arc(69 * e, y, 15), red, 1.1 * k, true); path(arc(69 * e, y, 1, 0, 7, 10), true); c.fillStyle = red; c.fill(); path(arc(20 * e, y, 1, 0, 7, 10), true); c.fill(); });
      const cr = [[89 * e, -4], [84.5 * e, -4], ...Array.from({ length: 9 }, (_, i) => { const y = -4 + i; return [(84.5 - 1.5 * (1 - (y / 4) ** 2)) * e, y]; }), [84.5 * e, 4], [89 * e, 4]]; path(cr, true); c.fillStyle = "rgba(90,169,230,.4)"; c.fill(); c.strokeStyle = red; c.lineWidth = k; c.stroke(); });
    c.restore();
    for (const [z, w, a] of [[0, 1.4, .5], [3.5, 1, .22]]) line(BOARD.map(([x, y]) => [x, y, z]), `rgba(190,212,216,${a})`, w * k, true);
  }
  function net(e, hot) {
    const k = Math.max(1, W / 900), f = [[89 * e, -3, 0], [89 * e, -3, 4], [89 * e, 3, 4], [89 * e, 3, 0]], b = [[92.4 * e, -3, 0], [90.6 * e, -3, 4], [90.6 * e, 3, 4], [92.4 * e, 3, 0]];
    path([f[1], f[2], b[2], b[3], b[0], b[1]], true); c.fillStyle = hot ? `rgba(${hot},.55)` : "rgba(255,255,255,.1)"; c.fill();
    [[f[0], b[0], b[1], f[1]], [f[3], b[3], b[2], f[2]], [b[0], b[3], b[2], b[1]]].forEach((p) => line(p, "rgba(255,255,255,.3)", .8 * k, true)); line(f, hot ? `rgb(${hot})` : "#ff6d63", 2 * k);
  }
  // A shot's spot: the away goalie guards the left end, the home goalie the right
  const spot = (x) => (x.home ? [x.x, x.y] : [-x.x, -x.y]);
  function column(x, a, tall = 1) {
    const [X, Y] = spot(x), z = (1.5 + Math.min(.6, x.xg) * 52) * tall, [x0, y0] = P(X, Y), [x1, y1] = P(X, Y, z), r = x.goal ? GOAL : SAVE, w = Math.max(x.goal ? 3 : 2, (x.goal ? 7.5 : 5) * W / 1000), R = w * (1 + Math.min(.6, x.xg) * 3);
    const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(${r},${a})`); g.addColorStop(1, `rgba(${r},0)`); c.strokeStyle = g; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1 - .01); c.stroke();
    c.beginPath(); c.ellipse(x0, y0, R, R * sin, 0, 0, 7); c.fillStyle = `rgba(${r},${a})`; c.fill();
  }
  function paint(now) {
    if (!W || !on) return; c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); c.clearRect(0, 0, W, H);
    const [A, B] = [on.g.away, on.g.home].map((t) => rgb(col(t)[0])), busy = new Set(fly.map((f) => f.x.key)); rink(A, B);
    const hot = {}; fly.forEach((f) => { f.p = (now - f.at) / f.ms; if (f.p > 1) hot[f.x.home ? 1 : -1] = f.x.goal ? GOAL : SAVE; }); net(-1, hot[-1]); net(1, hot[1]);
    on.shots.filter((x) => x.x != null && !busy.has(x.key)).sort((a, b) => spot(b)[1] - spot(a)[1]).forEach((x) => { const age = on.shots.length - on.shots.indexOf(x); column(x, x.goal ? .95 : Math.max(.36, .8 - age * .03), 1 + (calm.matches ? 0 : .07 * Math.sin(now / 700 + x.s))); });
    c.globalCompositeOperation = "lighter";
    for (const f of fly) {
      if (f.p < 0) continue; const [X, Y] = spot(f.x), e = f.x.home ? 1 : -1, r = f.x.goal ? GOAL : SAVE, at = (p) => { const m = p * p * (3 - 2 * p); return P(X + (89 * e - X) * m, Y * (1 - m), 1 + Math.sin(Math.PI * m) * 7); };
      column(f.x, .95, Math.min(1, f.p * 3));
      if (f.p <= 1) { for (let i = 0; i < 16; i++) { const p = f.p - i * .02; if (p < 0) break; const [x, y] = at(p); c.beginPath(); c.arc(x, y, (5 - i * .27) * Math.max(.7, W / 1000), 0, 7); c.fillStyle = i ? `rgba(${r},${.5 - i * .03})` : "#fff"; c.fill(); } }
      else { const o = f.p - 1; for (const s of [1, .55]) line(arc(89 * e, 0, 3 + o * (f.x.goal ? 60 : 26) * s, 0, 7, 36), `rgba(${r},${Math.max(0, 1 - o * .8)})`, 3, true);
        if (f.x.goal) { const [x, y] = P(89 * e, 0, 3), g = c.createRadialGradient(x, y, 0, x, y, W * .5); g.addColorStop(0, `rgba(${GOAL},${Math.max(0, .55 - o * .35)})`); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); } }
    }
    c.globalCompositeOperation = "source-over"; fly = fly.filter((f) => f.p < 2.3);
  }
  const loop = (now) => { raf = 0; if (!box.offsetParent) return; if (fly.length || now - prev > 48) { prev = now; paint(now); } if (!calm.matches && !document.hidden) raf = requestAnimationFrame(loop); };
  const run = () => { if (calm.matches) { fly = []; paint(performance.now()); } else if (!raf) raf = requestAnimationFrame(loop); };
  new ResizeObserver(() => { const w = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!w) return; W = w; H = cv.clientHeight; aim(); cv.width = Math.round(W * d); cv.height = Math.round(H * d); paint(performance.now()); run(); }).observe(cv);
  document.addEventListener("visibilitychange", () => document.hidden || run());

  /* ---------- what's on ---------- */
  const say = (x, slow) => { const now = Date.now(); if (now - said < (quick ? 1500 : 2500) && !slow) return; said = now; const e = q(".ls-say"), g = x.who; e.innerHTML = `<b>${x.goal ? "Goal" : x.xg >= HUGE ? "Huge Save" : "Save"}</b><span>${x.goal ? `${h(x.by || "")}${x.by ? " beats " : ""}${h(last(g.name))}` : `${h(last(g.name))}${x.by ? ` stops ${h(x.by)}` : ""}`}</span><small>${chance(x)} chance to score</small>`;
    e.className = "ls-say"; void e.offsetWidth; e.className = `ls-say pop ${x.goal ? "red" : ""}${slow ? " slow" : ""}`; };
  const shoot = (x, i = 0, slow) => { if (!calm.matches && x.x != null) fly.push({ x, at: performance.now() + i * 380, ms: slow ? 1700 : quick ? 420 : 800 }); };
  const heat = (g) => (ON(g.g) ? 100 : 0) + (DONE(g.g) ? 0 : (g.g.period || 0) * 6) - Math.abs((g.g.as || 0) - (g.g.hs || 0)) * 5 + g.shots.length / 10;
  const show = (g) => { if (on && on.g.id === g.g.id) { on = g; return; } on = g; since = Date.now(); fly = []; q(".ls-say").className = "ls-say"; };
  function who(g, side) {
    const e = q(side); if (!g) { set(e, ""); e.disabled = true; return; } e.disabled = false; e.dataset.id = g.id;
    if (e.lsWho !== g.id + g.no) { e.lsWho = g.id + g.no; e.innerHTML = `${jersey(TEAMS[g.team], g.no, g.name)}<span class="t"><b class="n">${h(g.name)}</b><span class="s"><b></b> saves</span><span class="p"></span></span>`; }
    const b = e.querySelector(".s b"), was = +b.textContent; if (was !== g.sv) { b.textContent = g.sv; if (was) { b.classList.remove("up"); void b.offsetWidth; b.classList.add("up"); } }
    e.querySelector(".p").textContent = `${g.ga} against, ${pct(g)}`;
  }
  function draw() {
    if (!on) return; const { g, l } = on, [a, b] = [l.filter((x) => x.team === g.away).pop(), l.filter((x) => x.team === g.home).pop()];
    set(q(".ls-games"), order.length < 2 ? "" : order.map((x) => `<button type="button" data-g="${x.g.id}" aria-pressed="${x.g.id === g.id}"${ON(x.g) ? ' class="on"' : ""}><b>${x.g.away} ${x.g.as ?? 0}</b> <b>${x.g.home} ${x.g.hs ?? 0}</b></button>`).join(""));
    who(a, ".ls-w.a"); who(b, ".ls-w.b"); set(q(".ls-sc"), `<span class="tm">${g.away}</span><b>${g.as ?? 0}</b><b>${g.hs ?? 0}</b><span class="tm">${g.home}</span><em${ON(g) ? ' class="on"' : ""}>${status(g)}</em>`);
    const [u, v] = [a, b].map((x) => (x && x.up != null ? x.up : 0)), t = q(".ls-tug"), at = 50 + Math.max(-46, Math.min(46, (u - v) * 13)); t.style.setProperty("--a", col(g.away)[0]); t.style.setProperty("--b", col(g.home)[0]); t.style.setProperty("--at", at + "%");
    const [s1, s2] = t.querySelectorAll("span"); s1.textContent = sg(a ? a.up : null); s2.textContent = sg(b ? b.up : null); s1.className = tone(a ? a.up : null); s2.className = tone(b ? b.up : null);
    const G = all.flatMap(([, x]) => x), best = G.flatMap((x) => x.s.filter((s) => !s.goal && s.xg != null).map((s) => ({ ...s, who: x }))).sort((x, y) => y.xg - x.xg).slice(0, 3);
    set(q(".ls-sn"), best.map((x, i) => `<button type="button" data-s="${x.key}" data-of="${x.who.game.id}"><i>${i + 1}</i>${jersey(TEAMS[x.who.team], x.who.no, x.who.name)}<span><b>${h(x.who.name)}</b>${x.by ? ` on ${h(x.by)}` : ""}<small>${when(x)}, ${x.who.game.away} at ${x.who.game.home}</small></span><strong>${chance(x)}<small>to score</small></strong></button>`).join("") || "<p>No saves yet</p>");
    const roll = G.filter((x) => x.run >= 5 && (ON(x.game) || !all.some(([y]) => ON(y)))).sort((x, y) => y.run - x.run)[0], zero = G.filter((x) => x.sa >= 10 && !x.ga && x.run != null).sort((x, y) => y.sv - x.sv).slice(0, 2);
    const siege = G.filter((x) => ON(x.game) && x.s.length).map((x) => { const end = Math.max(...all.find(([y]) => y.id === x.game.id)[1].flatMap((y) => y.s.map((s) => s.s))); return [x, x.s.filter((s) => s.s > end - 600).length]; }).filter((x) => x[1] >= 5).sort((x, y) => y[1] - x[1])[0];
    set(q(".ls-hc"), [...zero.map((x) => [DONE(x.game) ? "Shutout" : "Shutout watch", x, `${x.sv}`, "saves"]), roll && ["On a roll", roll, roll.run, "straight saves"], siege && ["Under siege", siege[0], siege[1], "shots in 10 minutes"]].filter(Boolean).filter((x, i, l) => G.length < 3 || l.findIndex((y) => y[1].id === x[1].id) === i).slice(0, 3)
      .map(([t, x, n, w]) => `<button type="button" data-id="${x.id}" style="--c:${col(x.team)[0]}"><i></i><span><small>${t}</small><b>${h(x.name)}</b></span><strong>${n}<small>${w}</small></strong></button>`).join("") || "<p>Warming up</p>");
  }
  // how.quick: a replay, many shots at once. how.tour: TV Mode, moves on by itself
  function update(list, how = {}) {
    all = list; quick = !!how.quick; const now = Date.now(), hold = quick ? 6500 : HOLD;
    order = list.filter(([, l]) => l.some((x) => x.s.length)).map(([g, l]) => { const shots = flat(l); shots.forEach((x) => (x.key = `${g.id}-${x.g}-${x.s}-${x.x}-${x.y}`)); l.forEach((y) => y.s.forEach((x) => (x.key = `${g.id}-${x.g}-${x.s}-${x.x}-${x.y}`))); return { g, l, shots }; });
    if (!order.length) { on = null; box.hidden = true; return; } box.hidden = false;
    let big = null; const fresh = new Map(); order.forEach((g) => { const n = seen.get(g.g.id); if (n != null && g.shots.length > n && g.shots.length - n < (quick ? 12 : 6)) { const x = g.shots.slice(n); fresh.set(g.g.id, x); const b = x.find((y) => y.goal) || x.find((y) => y.xg >= HUGE); if (b && (!big || (b.goal && !big.b.goal))) big = { g, b }; } seen.set(g.g.id, g.shots.length); });
    const cur = on && order.find((g) => g.g.id === on.g.id);
    if (!cur) { held = false; show([...order].sort((a, b) => heat(b) - heat(a))[0]); }
    else { show(cur); if (!held && now - since > hold) { if (big && big.g !== cur) show(big.g); else if (how.tour || (!ON(cur.g) && order.some((g) => ON(g.g)))) { const pool = order.some((g) => ON(g.g)) ? order.filter((g) => ON(g.g)) : order; if (pool.length > 1 || pool[0] !== cur) show(pool[(pool.indexOf(cur) + 1) % pool.length]); } } }
    const mine = fresh.get(on.g.id) || []; mine.forEach((x, i) => shoot(x, i)); const m = mine.filter((x) => x.x != null && (x.goal || x.xg >= HUGE)).pop(); if (m) setTimeout(() => on && on.g.id === m.who.game.id && say(m), calm.matches ? 0 : quick ? 420 : 800);
    set(q(".ls-up div"), (how.soon || []).slice(0, 5).map((x) => `<p><b>${x[0]}</b><span>${h(x[1])}<br>${h(x[2])}</span></p>`).join("")); q(".ls-up").classList.toggle("some", !!(how.soon || []).length); draw(); run();
  }
  box.addEventListener("click", (e) => {
    const g = e.target.closest("[data-g]"), s = e.target.closest("[data-s]"), id = e.target.closest("[data-id]");
    if (id) return open(+id.dataset.id);
    if (g) { held = true; show(order.find((x) => x.g.id === +g.dataset.g)); q(`[data-g="${g.dataset.g}"]`); draw(); run(); q(`.ls-games [data-g="${g.dataset.g}"]`)?.focus(); }
    if (s) { const o = order.find((x) => x.g.id === +s.dataset.of), x = o && o.shots.find((y) => y.key === s.dataset.s); if (!x) return; held = true; show(o); fly = []; draw(); shoot(x, 0, true); run(); setTimeout(() => say(x, true), calm.matches ? 0 : 1650); q(".ls-top").scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" }); }
  });
  return { update, reset() { seen.clear(); on = null; held = false; fly = []; }, free() { held = false; } };
};
