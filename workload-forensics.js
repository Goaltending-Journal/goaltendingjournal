/* Workload in the NHL Depth Charts (Goldy, 2026-12-29): how each club deploys its NHL, AHL and ECHL goalies. Beside each name runs the
   shots that goalie faced over the trailing 14 days, colored by the league each game was played in, so a call-up shows as a change of
   color. Every game is a dot on it: solid for a start, hollow for coming off the bench. Pointing near a dot tells that game.
   It draws itself when it scrolls into view; pointing at any track moves the date for every goalie.
   Data: workload-data.js (build_workload.py). GRP_WORK(stage) returns
     axis()         the key and the months, for the top of the chart
     cell(id, name) one goalie's track
     last(name)     the league of a goalie's latest AHL or ECHL game
     team(name)     that game's league and team, as "AHL:SD"
     start(), stop() */
window.GRP_WORK = (el) => {
  const D = window.WORKLOAD, DAY = 864e5, ms = (d) => Date.parse(d + "T00:00:00Z"), WIN = 14;
  const COL = { NHL: "var(--t-dev)", AHL: "var(--t-vis)", ECHL: "var(--t-bio)" };
  const nhl = {};   // goalie id -> [date, shots, league, started, home, opponent]
  let S0 = Infinity;
  Object.values(D.clubs).forEach((l) => l.forEach((g) => { S0 = Math.min(S0, ms(g[0])); g[4].forEach(([id, sa, , st]) => (nhl[id] = nhl[id] || []).push([g[0], sa, "NHL", st, g[2], g[1]])); }));
  const N = Math.round((ms(D.asOf) - S0) / DAY), at = (d) => (ms(d) - S0) / DAY, label = (n) => new Date(S0 + n * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const games = (id, name) => [...(nhl[id] || []), ...((D.minors || {})[name] || []).map((g) => [g[1], g[5], g[0], g[6], g[4], g[3]])].map((g) => [at(g[0]), ...g.slice(1)]).filter((g) => g[0] >= 0 && g[0] <= N).sort((a, b) => a[0] - b[0]);
  const load = (l) => Array.from({ length: N + 1 }, (_, d) => l.reduce((n, g) => n + (g[0] <= d && g[0] > d - WIN ? g[1] : 0), 0));
  const top = 1.04 * Math.max(1, ...Object.values(nhl).map((l) => Math.max(...load(l.map((g) => [at(g[0]), g[1]])))), ...Object.keys(D.minors || {}).map((n) => Math.max(...load(games(0, n)))));
  // The shots scale, the same for the whole league so rows compare: values and faint lines on every row (Goldy, 2026-12-29)
  const by = [50, 100, 200, 250, 500].find((s) => top / s < 4) || 1000, marks = [0, 1, 2, 3].map((i) => i * by).filter((s) => s <= top);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, H = 64, Y = (s) => H - 2 - s / top * (H - 6);
  let R = [], raf = 0, seen = false, on = false, uid = 0;

  function wave(r) {
    const v = r.v, k = `wf${uid++}`, X = (d) => (d / N * 600).toFixed(1), p = v.map((s, d) => `${X(d)} ${Y(s).toFixed(1)}`).join("L");
    const stops = []; r.g.forEach((g, i) => { const c = COL[g[2]], b = r.g[i - 1]; if (b && b[2] !== g[2]) stops.push([b[0] + (g[0] - b[0]) * .35, COL[b[2]]], [g[0], c]); else if (!b) stops.push([0, c]); });
    return `<svg viewBox="0 0 600 ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${k}" gradientUnits="userSpaceOnUse" x1="0" x2="600" y1="0" y2="0">${stops.map(([d, c]) => `<stop offset="${(d / N).toFixed(4)}" style="stop-color:${c}"/>`).join("")}</linearGradient>
      <linearGradient id="${k}f" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient><mask id="${k}m" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="${H}"><rect width="600" height="${H}" fill="url(#${k}f)"/></mask></defs>
      <path class="fill" mask="url(#${k}m)" fill="url(#${k})" d="M0 ${H}L${p}L600 ${H}Z"/><path class="ln" stroke="url(#${k})" d="M${p}"/><path class="gl" pathLength="1" d="M${p}"/></svg>`;
  }
  const dots = (r) => r.g.map((g) => `<i class="${g[3] ? "" : "re"}" style="left:${(g[0] / N * 100).toFixed(2)}%;top:${(Y(r.v[g[0]]) / H * 100).toFixed(1)}%;--c:${COL[g[2]]}"></i>`).join("");

  function set(d) {
    R.forEach((r) => {
      if (!r.g.length) return;
      r.el.style.setProperty("--x", `${d / N * 100}%`);
      const a = Math.floor(d), v = r.v[a] + ((r.v[a + 1] ?? r.v[a]) - r.v[a]) * (d - a), g = r.g.filter((x) => x[0] <= d).pop() || r.g[0];
        r.bead.style.left = `${d / N * 100}%`; r.bead.style.top = `${Y(v) / H * 100}%`; r.bead.style.setProperty("--c", COL[g[2]]);
    });
    const last = (l) => { const g = l.filter((x) => x[0] <= d + .01).pop(); return g && g[2] === "NHL" && g[3] ? g[0] : -1; }, best = Math.max(...R.map((r) => last(r.g)));
    R.forEach((r) => r.li.classList.toggle("on", best >= 0 && last(r.g) === best));   // the club's latest starter lights up
    const b = el.querySelector(".wf-mo b"); if (!b) return; b.textContent = label(Math.round(d)); b.style.left = `clamp(26px,${d / N * 100}%,calc(100% - 26px))`;
  }
  function run() {
    cancelAnimationFrame(raf); el.classList.remove("done");
    if (still) { set(N); return; }
    const t0 = performance.now(), step = (t) => { const p = Math.min(1, Math.max(0, t - t0) / 5500); set(p * N); if (p < 1) raf = requestAnimationFrame(step); else el.classList.add("done"); };
    raf = requestAnimationFrame(step);
  }
  const scale = `<div class="wf-y" aria-hidden="true">${marks.map((s) => `<i style="top:${(Y(s) / H * 100).toFixed(1)}%"><b>${s}</b></i>`).join("")}</div>`;
  const inner = (r) => (r.g.length ? `${scale}<div class="wf-r">${wave(r)}${dots(r)}</div><u></u>` : "");
  function axis() {
    const months = []; for (let d = new Date(S0); +d <= S0 + N * DAY; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) if (d.getUTCDate() < 20) months.push(`<span style="left:${((+d - S0) / DAY / N * 100).toFixed(2)}%">${d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>`);
    R = [];   // a new chart starts here
    return `<div class="wf-ax"><div></div><div><div class="wf-k"><b>Workload</b><small>Shots faced, last 14 days</small><span><i></i>Start</span><span><i class="re"></i>Off the bench</span></div><div class="wf-mo" aria-hidden="true">${months.join("")}<b></b></div></div></div>`;
  }
  function cell(id, name) {
    const g = games(id, name), r = { g, v: load(g) }, i = R.push(r) - 1;
    const n = ["NHL", "AHL", "ECHL"].map((x) => [x, g.filter((y) => y[2] === x)]).filter((x) => x[1].length).map(([x, l]) => `${x}: ${l.filter((y) => y[3]).length} starts, ${l.filter((y) => !y[3]).length} off the bench`).join(". ");
    return `<div class="wf-p${g.length ? "" : " no"}" data-i="${i}" role="img" aria-label="${n || "No games yet"}">${inner(r)}</div>`;
  }
  function bind() {
    el.classList.remove("done", "held");
    el.querySelectorAll(".wf-p").forEach((p) => { const r = R[+p.dataset.i]; r.el = p; r.li = p.closest("li"); r.bead = p.querySelector("u"); });
    set(0); if (seen) run();
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !seen) { seen = true; if (on) run(); } else if (!e.isIntersecting) seen = false; }), { threshold: .1 });
  const move = (e) => {
    const p = e.target.closest(".wf-p:not(.no)"); if (!on || !p) { hideTip(); return; }
    const b = p.getBoundingClientRect(), d = Math.max(0, Math.min(N, (e.clientX - b.left) / b.width * N));
    const g = R[+p.dataset.i].g.reduce((m, x) => (!m || Math.abs(x[0] - d) < Math.abs(m[0] - d) ? x : m), null), near = Math.abs(g[0] - d) / N * b.width < 9;
    cancelAnimationFrame(raf); el.classList.add("done", "held"); set(near ? g[0] : d);
    if (near) showTip(e, `<b>${g[3] ? "Start" : "Off the bench"}</b>${label(g[0])} ${g[4] ? "vs." : "at"} ${esc(g[5])} (${g[2]})<br>${g[1]} shots`); else hideTip();
  };
  el.addEventListener("pointermove", move); el.addEventListener("pointerdown", move);
  el.addEventListener("pointerleave", () => { hideTip(); if (el.classList.contains("held")) { el.classList.remove("held"); set(N); } });
  // one goalie's line for a Share picture: the last-14-days load through the season and a dot a game, each from 0 to 1
  const track = (id, name) => { const g = games(id, name), v = load(g), css = getComputedStyle(el); return g.length ? { v: v.map((s) => s / top), g: g.map((x) => ({ x: x[0] / N, y: v[x[0]] / top, start: !!x[3], color: css.getPropertyValue(COL[x[2]].slice(4, -1)).trim() })) } : null; };
  const months = () => { const m = []; for (let d = new Date(S0); +d <= S0 + N * DAY; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) if (d.getUTCDate() < 20) m.push([(+d - S0) / DAY / N, d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })]); return m; };
  return { axis, cell, track, months, last: (name) => { const l = (D.minors || {})[name]; return l && l.length ? l[l.length - 1][0] : ""; }, team: (name) => { const l = (D.minors || {})[name]; return l && l.length ? `${l[l.length - 1][0]}:${l[l.length - 1][2]}` : ""; },
    start() { on = true; seen = false; bind(); io.disconnect(); io.observe(el.querySelector(".tm-tl")); },
    stop() { on = false; cancelAnimationFrame(raf); io.disconnect(); el.classList.remove("done", "held"); } };
};
