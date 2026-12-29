/* Workload Forensics on NHL Depth Charts (Goldy, 2026-12-29): how each club deploys its NHL, AHL and ECHL goalies. One row per goalie,
   colored by the league each game was played in, so a call-up shows as a change of color. Two views:
     Load Wave:   shots faced over the trailing 14 days
     Game Blocks: one block per game, taller for more shots, hollow in relief
   It draws itself when it scrolls into view; pointing at any row moves the date for every row. Names open the goalie sidebar.
   Data: workload-data.js (build_workload.py). GRP_WORK(el, { rows, sweater, open }) returns { open(club), hide() } */
window.GRP_WORK = (el, V) => {
  const D = window.WORKLOAD, DAY = 864e5, ms = (d) => Date.parse(d + "T00:00:00Z"), WIN = 14;
  const COL = { NHL: "var(--t-dev)", AHL: "var(--t-vis)", ECHL: "var(--t-bio)" };
  const nhl = {};   // goalie id -> [date, shots, league, started]
  let S0 = Infinity;
  Object.values(D.clubs).forEach((l) => l.forEach((g) => { S0 = Math.min(S0, ms(g[0])); g[4].forEach(([id, sa, , st]) => (nhl[id] = nhl[id] || []).push([g[0], sa, "NHL", st])); }));
  const N = Math.round((ms(D.asOf) - S0) / DAY), at = (d) => (ms(d) - S0) / DAY, label = (n) => new Date(S0 + n * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const games = (id, name) => [...(nhl[id] || []), ...((D.minors || {})[name] || []).map((g) => [g[1], g[5], g[0], g[6]])].map((g) => [at(g[0]), ...g.slice(1)]).filter((g) => g[0] >= 0 && g[0] <= N).sort((a, b) => a[0] - b[0]);
  const load = (l) => Array.from({ length: N + 1 }, (_, d) => l.reduce((n, g) => n + (g[0] <= d && g[0] > d - WIN ? g[1] : 0), 0));
  const top = 1.04 * Math.max(1, ...Object.values(nhl).map((l) => Math.max(...load(l.map((g) => [at(g[0]), g[1]])))), ...Object.keys(D.minors || {}).map((n) => Math.max(...load(games(0, n)))));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, H = 64, Y = (s) => H - 2 - s / top * (H - 6);
  let mode = "wave", club = null, R = [], raf = 0, seen = false, uid = 0;

  function wave(r) {
    const v = r.v, k = `wf${uid++}`, X = (d) => (d / N * 600).toFixed(1), p = v.map((s, d) => `${X(d)} ${Y(s).toFixed(1)}`).join("L");
    const stops = []; r.g.forEach((g, i) => { const c = COL[g[2]], b = r.g[i - 1]; if (b && b[2] !== g[2]) stops.push([b[0] + (g[0] - b[0]) * .35, COL[b[2]]], [g[0], c]); else if (!b) stops.push([0, c]); });
    return `<svg viewBox="0 0 600 ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${k}" gradientUnits="userSpaceOnUse" x1="0" x2="600" y1="0" y2="0">${stops.map(([d, c]) => `<stop offset="${(d / N).toFixed(4)}" style="stop-color:${c}"/>`).join("")}</linearGradient>
      <linearGradient id="${k}f" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient><mask id="${k}m" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="${H}"><rect width="600" height="${H}" fill="url(#${k}f)"/></mask></defs>
      <path class="fill" mask="url(#${k}m)" fill="url(#${k})" d="M0 ${H}L${p}L600 ${H}Z"/><path class="ln" stroke="url(#${k})" d="M${p}"/><path class="gl" pathLength="1" d="M${p}"/></svg>`;
  }
  const blocks = (r) => r.g.map((g) => `<i class="${g[3] ? "" : "re"}" data-d="${g[0]}" style="left:${(g[0] / (N + 1) * 100).toFixed(2)}%;--h:${Math.max(6, Math.min(100, g[1] / 48 * 100)).toFixed(0)}%;--c:${COL[g[2]]}"></i>`).join("");

  function set(d) {
    R.forEach((r) => {
      if (!r.g.length) return;
      r.el.style.setProperty("--x", `${d / N * 100}%`);
      if (mode === "wave") { const a = Math.floor(d), v = r.v[a] + ((r.v[a + 1] ?? r.v[a]) - r.v[a]) * (d - a), g = r.g.filter((x) => x[0] <= d).pop() || r.g[0];
        r.bead.style.left = `${d / N * 100}%`; r.bead.style.top = `${Y(v) / H * 100}%`; r.bead.style.setProperty("--c", COL[g[2]]); }
      else r.el.querySelectorAll("i").forEach((b) => b.classList.toggle("in", +b.dataset.d <= d + .01));
    });
    const last = (l) => { const g = l.filter((x) => x[0] <= d + .01).pop(); return g && g[2] === "NHL" && g[3] ? g[0] : -1; }, best = Math.max(...R.map((r) => last(r.g)));
    R.forEach((r) => r.li.classList.toggle("on", best >= 0 && last(r.g) === best));   // the club's latest starter lights up
    const b = el.querySelector(".wf-mo b"); b.textContent = label(Math.round(d)); b.style.left = `clamp(26px,${d / N * 100}%,calc(100% - 26px))`;
  }
  function run() {
    cancelAnimationFrame(raf); el.classList.remove("done");
    if (still) { set(N); return; }
    const t0 = performance.now(), step = (t) => { const p = Math.min(1, Math.max(0, t - t0) / 5500); set(p * N); if (p < 1) raf = requestAnimationFrame(step); else el.classList.add("done"); };
    raf = requestAnimationFrame(step);
  }
  function draw() {
    const rows = V.rows(club); R = [];
    const months = []; for (let d = new Date(S0); +d <= S0 + N * DAY; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) if (d.getUTCDate() < 20) months.push(`<span style="left:${((+d - S0) / DAY / N * 100).toFixed(2)}%">${d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>`);
    el.innerHTML = `<div class="tm-dh"><h3>Workload Forensics</h3><div class="wf-v">${[["wave", "Load Wave"], ["blocks", "Game Blocks"]].map(([k, t]) => `<button type="button" data-m="${k}" aria-pressed="${mode === k}">${t}</button>`).join("")}</div></div>
      <div class="wf-b ${mode}"><div class="wf-ax"><span>${mode === "wave" ? "Shots faced, last 14 days" : "Shots faced, each game"}</span><div class="wf-mo" aria-hidden="true">${months.join("")}<b></b></div></div>
      ${["NHL", "AHL", "ECHL"].map((L) => { const l = rows.filter((r) => r.L === L); return l.length ? `<h4><i style="--c:${COL[L]}"></i>${L}</h4><ul>${l.map((r) => { const g = games(r.id, r.name), q = { ...r, g, v: load(g) }, i = R.push(q) - 1;
        const n = ["NHL", "AHL", "ECHL"].map((x) => [x, g.filter((y) => y[2] === x).length]).filter((x) => x[1]).map((x) => `${x[1]} ${x[0]} games`).join(", ");
        return `<li data-i="${i}"><div class="tm-nm">${L === "NHL" ? V.sweater(club, r.id) : ""}<button type="button" data-n="${i}">${esc(r.name)}</button></div><div class="wf-p${g.length ? "" : " no"}" role="img" aria-label="${n || "No games yet"}">${g.length ? `<div class="wf-r">${mode === "wave" ? wave(q) : blocks(q)}</div>${mode === "wave" ? `<u></u>` : ""}` : ""}</div></li>`; }).join("")}</ul>` : ""; }).join("")}</div>`;
    el.querySelectorAll("li[data-i]").forEach((li) => { const r = R[+li.dataset.i]; r.li = li; r.el = li.querySelector(".wf-p"); r.bead = li.querySelector("u"); });
    set(0); if (seen) run();
  }
  new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !seen) { seen = true; if (club) run(); } else if (!e.isIntersecting) seen = false; }), { threshold: .2 }).observe(el);
  const move = (e) => { const p = e.target.closest(".wf-p"); if (!p) return; const b = p.getBoundingClientRect(); cancelAnimationFrame(raf); el.classList.add("done", "held"); set(Math.max(0, Math.min(N, (e.clientX - b.left) / b.width * N))); };
  el.addEventListener("pointermove", move); el.addEventListener("pointerdown", move);
  el.addEventListener("pointerleave", () => { if (el.classList.contains("held")) { el.classList.remove("held"); set(N); } });
  el.addEventListener("click", (e) => {
    const m = e.target.closest("button[data-m]"); if (m) { if (m.dataset.m !== mode) { mode = m.dataset.m; seen = true; draw(); el.querySelector(`[data-m="${mode}"]`).focus({ preventScroll: true }); } return; }
    const n = e.target.closest("button[data-n]"); if (n) { const r = R[+n.dataset.n]; V.open(r.id, r.name, club); }
  });
  return { open(c) { club = c; el.hidden = false; const k = V.team(c); el.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent}`; draw(); }, hide() { cancelAnimationFrame(raf); club = null; el.hidden = true; } };
};
