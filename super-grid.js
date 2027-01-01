/* The Stats Grid (#sgSec, a tab of Goalie Radar; Super Grids until 2026-12-31): every goalie and every number the site holds, in one table.
   Data: super-grid-data.js (build_super_grid.py). Uses the page's own helpers ($, esc, store, fmtSv, signed, segBtns, last, byId,
   openGoalie, showTip, hideTip). Colors are league ranks: goalies under `minSA` shots, and save percentages on fewer than `minN`
   shots, keep their number but get no rank or color. */
(function () {
  const D = window.SUPER_GRID, sec = $("#sgSec"); if (!sec) return;
  if (!D || !D.rows.length) { sec.hidden = true; return; }
  const COLS = D.cols.map((c, i) => ({ ...c, i })), GROUPS = [...new Set(COLS.map((c) => c.g))], at = Object.fromEntries(COLS.map((c) => [c.k, c.i]));
  const ROWS = D.rows.map(([id, name, team, v]) => ({ id, name, team, v, who: GRP_JERSEY.short(name, D.rows.map((r) => r[1])) }));
  const st = { group: store.get("sg:group", "All"), wall: store.get("sg:wall", true), pins: store.get("sg:pins", []), sort: { i: at.war, dir: -1 }, q: "", team: "", min: 0 };
  if (st.group !== "All" && !GROUPS.includes(st.group)) st.group = "All";

  /* ---------- league ranks: 1 is best ---------- */
  const val = (r, c) => c < 0 ? r[c === -1 ? "who" : "team"] : r.v[c];
  for (const c of COLS) {
    c.rank = new Map(); c.of = 0; if (!c.b) continue;
    const pool = ROWS.filter((r) => r.v[c.i] != null && r.v[at.sa] >= D.minSA && (!c.c || r.v[at[c.c]] >= D.minN));
    c.of = pool.length;
    for (const r of pool) c.rank.set(r, 1 + pool.filter((o) => (o.v[c.i] - r.v[c.i]) * c.b > 0).length);
  }
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const FMT = {
    i: (v) => Math.round(v).toLocaleString("en-US"), 1: (v) => v.toFixed(1), 2: (v) => v.toFixed(2), 3: (v) => v.toFixed(3).replace(/^0/, ""),
    s1: (v) => signed(v, 1), s2: (v) => signed(v, 2), d: (v) => signed(v, 3).replace("0.", "."), p: (v) => fmtSv(v), t: (v) => esc(v), h: (v) => `${Math.floor(v / 12)}′${v % 12}″`,
  };
  const txt = (c, v) => v == null ? "–" : FMT[c.f](v);

  /* ---------- drawing ---------- */
  const shown = () => st.wall ? COLS.filter((c) => c.b && c.of >= 25 && (st.group === "All" || c.g === st.group)) : COLS.filter((c) => st.group === "All" || c.g === st.group);
  function list() {
    const q = st.q.trim().toLowerCase(), { i, dir } = st.sort;
    const rows = ROWS.filter((r) => st.pins.includes(r.id) || ((!q || r.name.toLowerCase().includes(q) || r.team.toLowerCase().includes(q)) && (!st.team || r.team === st.team) && (r.v[at.sa] || 0) >= st.min));
    const by = (a, b) => { const A = val(a, i), B = val(b, i); return A == null ? (B == null ? 0 : 1) : B == null ? -1 : (typeof A === "string" ? A.localeCompare(B) : A - B) * dir || a.who.localeCompare(b.who); };
    return rows.sort((a, b) => st.pins.includes(b.id) - st.pins.includes(a.id) || by(a, b));
  }
  const cell = (r, c) => {
    const v = r.v[c.i], k = c.rank.get(r), on = c.i === st.sort.i ? " on" : "";
    if (k == null) return `<td data-c="${c.i}" class="${v == null ? "no" : c.b ? "thin" : ""}${on}">${txt(c, v)}</td>`;
    const p = c.of > 1 ? 1 - (k - 1) / (c.of - 1) : .5, a = Math.round(Math.abs(p - .5) * 200);
    return `<td data-c="${c.i}" class="${p >= .5 ? "hi" : "lo"}${on}" style="--a:${a}">${txt(c, v)}</td>`;
  };
  const sortAttr = (i) => st.sort.i === i ? ` aria-sort="${st.sort.dir < 0 ? "descending" : "ascending"}"` : "";
  const table = $("#sgTbl"), wrap = $("#sgWrap");
  function draw() {
    if (st.wall && !shown().length) st.group = "All";   // a group of plain counts has nothing to color
    const cols = shown(), rows = list(), first = new Set(GROUPS.map((g) => cols.find((c) => c.g === g)).filter(Boolean));
    if (st.sort.i >= 0 && !cols.some((c) => c.i === st.sort.i)) { st.sort = { i: (cols.find((c) => c.b) || cols[0]).i, dir: -1 }; if (COLS[st.sort.i].b < 0) st.sort.dir = 1; return draw(); }
    sec.classList.toggle("wall", st.wall);
    const gs = GROUPS.map((g) => [g, cols.filter((c) => c.g === g).length]).filter((x) => x[1]);
    table.tHead.innerHTML = `<tr class="sg-g"><td></td>${gs.map(([g, n]) => `<th colspan="${n}" scope="colgroup"${st.wall && n * 16 < g.length * 7 ? ' aria-label="' + g + '"' : ""}><span>${st.wall && n * 16 < g.length * 7 ? "" : g}</span></th>`).join("")}</tr>
      <tr class="sg-c"><th scope="col"${sortAttr(-1)}><button type="button" data-s="-1">Goalie</button></th>${cols.map((c) => `<th scope="col" data-c="${c.i}"${first.has(c) ? ' class="f"' : ""}${sortAttr(c.i)}><button type="button" data-s="${c.i}" aria-label="${esc(c.n)}">${esc(c.t)}</button></th>`).join("")}</tr>`;
    let n = 0;
    table.tBodies[0].innerHTML = rows.map((r) => { const pin = st.pins.includes(r.id); return `<tr data-id="${r.id ?? ""}"${pin ? ' class="pin"' : ""}><th scope="row"><i>${pin ? "" : ++n}</i><button type="button" data-open="${r.id ?? ""}">${esc(r.who)}</button><small>${esc(r.team)}</small></th>${cols.map((c) => cell(r, c)).join("")}</tr>`; }).join("")
      || `<tr><td class="sg-none" colspan="${cols.length + 1}">No goalies match.</td></tr>`;
    $("#sgGroups").innerHTML = ["All", ...GROUPS.filter((g) => !st.wall || COLS.some((c) => c.g === g && c.b && c.of >= 25))].map((g) => `<button type="button" data-g="${g}" aria-pressed="${g === st.group}">${g}</button>`).join("");
    $("#sgView").innerHTML = segBtns([["wall", "Heat Wall"], ["grid", "Numbers"]], st.wall ? "wall" : "grid");
    $("#sgClear").hidden = !st.pins.length;
  }
  $("#sgTeam").innerHTML = `<option value="">All teams</option>` + [...new Set(ROWS.map((r) => r.team))].sort().map((t) => `<option>${esc(t)}</option>`).join("");
  $("#sgMin").innerHTML = [[0, "Any workload"], [150, "150+ shots"], [400, "400+ shots"], [700, "700+ shots"]].map(([v, t]) => `<option value="${v}">${t}</option>`).join("");

  /* ---------- controls ---------- */
  sec.addEventListener("click", (e) => {
    const t = e.target, g = t.closest("[data-g]"), v = t.closest("#sgView [data-v]"), s = t.closest("[data-s]"), o = t.closest("[data-open]"), r = t.closest("tbody tr[data-id]");
    if (g) { st.group = g.dataset.g; store.set("sg:group", st.group); draw(); wrap.scrollLeft = 0; sec.querySelector('#sgGroups [aria-pressed="true"]').focus(); return; }
    if (v) { st.wall = v.dataset.v === "wall"; store.set("sg:wall", st.wall); draw(); wrap.scrollTo(0, 0); sec.querySelector('#sgView [aria-pressed="true"]').focus(); return; }
    if (s) { const i = +s.dataset.s; st.sort = st.sort.i === i ? { i, dir: -st.sort.dir } : { i, dir: i < 0 || COLS[i].b < 0 || COLS[i].f === "t" ? 1 : -1 }; draw(); sec.querySelector(`[data-s="${i}"]`).focus({ preventScroll: true }); return; }
    if (o && o.dataset.open) { openGoalie(+o.dataset.open); return; }
    if (t.closest("#sgClear")) { st.pins = []; store.set("sg:pins", st.pins); draw(); return; }
    if (t.closest("#sgFull")) { full(!sec.classList.contains("full")); return; }
    if (r && r.dataset.id) { const id = +r.dataset.id; st.pins = st.pins.includes(id) ? st.pins.filter((x) => x !== id) : [...st.pins, id]; store.set("sg:pins", st.pins); draw(); }
  });
  function full(on) { sec.classList.toggle("full", on); document.documentElement.classList.toggle("sg-lock", on); $("#sgFull").textContent = on ? "Close" : "Full Screen"; }
  addEventListener("keydown", (e) => { if (e.key === "Escape" && sec.classList.contains("full") && $("#drawer")?.hidden !== false) full(false); }, true);   // first in line, so one Escape closes the profile and the next leaves full screen
  $("#sgQ").addEventListener("input", (e) => { st.q = e.target.value; draw(); });
  $("#sgTeam").addEventListener("change", (e) => { st.team = e.target.value; draw(); });
  $("#sgMin").addEventListener("change", (e) => { st.min = +e.target.value; draw(); });

  /* ---------- hover: the name, the rank and the shots behind it ---------- */
  table.addEventListener("mousemove", (e) => {
    const c = COLS[e.target.closest("[data-c]")?.dataset.c]; if (!c) return hideTip();
    const tr = e.target.closest("tbody tr"), r = tr && ROWS.find((x) => String(x.id ?? "") === tr.dataset.id && x.who === tr.querySelector("button").textContent);
    if (!r) return showTip(e, `<b>${esc(c.n)}</b>${c.b ? "Click to sort, best first" : "Click to sort"}`);
    const k = c.rank.get(r), n = c.c && r.v[at[c.c]];
    showTip(e, `<b>${esc(r.who)}</b>${esc(c.n)}: ${txt(c, r.v[c.i])}${k ? `<br>${ord(k)} of ${c.of}` : ""}${n != null && n !== false && c.c ? `${k ? " · " : "<br>"}${n} shot${n === 1 ? "" : "s"}` : ""}`);
  });
  table.addEventListener("mouseleave", hideTip);
  // for the Share picture: the goalies on top by the stat the table is sorted by
  D.top = () => { const c = COLS[st.sort.i] || COLS[at.war], num = (r) => (window.GRP_NUMBER ? GRP_NUMBER(r.id) : ""); return { date: D.asOf, rows: list().filter((r) => r.v[c.i] != null).slice(0, 60).map((r) => ({ team: r.team, no: num(r), name: r.name, say: c.n, end: txt(c, r.v[c.i]) })) }; };
  draw();
})();
