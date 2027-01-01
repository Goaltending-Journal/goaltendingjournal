/* HUD for the Master Oracle 3D: the Broadcast style Goldy picked (2026-12-16).
   Left rail (as on the other Oracles): search, Research Topics, and a vertical year column (one row per year, a dot per
   study; drag down the years for a range, click a dot to fly to that study). Over the globe: a score bug for the current
   view (GRP | topic | years), a lock-on reticle with a leader line, zoom controls, and the study as a broadcast lower third
   with its closest related studies (from the 3090 layout) as links to follow. No text ever sits on the globe itself.
   On phones the rail sits on top and the years become a compact horizontal bar. */
const O = window.GRP_ORACLE3D, $ = (id) => document.getElementById(id.startsWith("o3-") ? id : "o3-" + id) || document.getElementById(id), stage = $("o3-stage"), cv = $("o3-canvas");
const NAME = Object.fromEntries(O.TOPICS);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// canvas coordinates -> stage coordinates
const scr = (v) => { const p = O.screen(v); p.x += cv.offsetLeft; p.y += cv.offsetTop; return p; };

// ---------- lower third + reticle ----------
const card = $("card"), ret = $("ret"), leader = document.querySelector("#o3-leader path, #leader path");
let shown = null;
const hrefOf = (s) => s.doi ? "https://doi.org/" + s.doi : s.link || (s.pmid ? "https://pubmed.ncbi.nlm.nih.gov/" + s.pmid + "/" : null);
const short = (t, n = 64) => t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t;
function showCard(s) {
  shown = s;
  if (!s) { card.classList.remove("on"); ret.classList.remove("on"); leader.setAttribute("d", ""); return; }
  stage.style.setProperty("--rc", O.colour(s.tp[0]));
  const href = hrefOf(s), tags = s.tp.map((k) => `<span style="--c:${O.colour(k)}">${esc(NAME[k])}</span>`).join("");
  const open = href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">Open study ↗</a>` : "";
  const btn = (t) => `<button class="rl" data-s="${O.studies.indexOf(t)}" style="--c:${O.colour(t.tp[0])}"><em>${esc(t.yl)}</em>${esc(short(t.t))}</button>`;
  const rel = (s.near || []).slice(0, 3).map(btn).join(""), also = (s.also || []).slice(0, 4).map(btn).join("");
  card.innerHTML = `<div class="lt-y"><small>${esc(NAME[s.tp[0]])}</small><b>${s.y}</b></div><div class="lt-b"><h3>${esc(s.t)}</h3><div class="by">${esc(s.a)}${s.j ? " · " + esc(s.j) : ""}</div><div class="tg">${tags}${open}</div>${rel ? `<div class="rel"><span class="rh">Related</span>${rel}</div>` : ""}${also ? `<div class="rel"><span class="rh">Also related</span>${also}</div>` : ""}</div>`;
  card.classList.add("on"); ret.classList.remove("on"); void ret.offsetWidth; ret.classList.add("on");
}
card.addEventListener("click", (e) => { const b = e.target.closest(".rl"); if (b) O.select(O.studies[+b.dataset.s]); });
O.ev.addEventListener("select", (e) => showCard(e.detail || null));
O.ev.addEventListener("hover", (e) => { if (!O.state.sel) showCard(e.detail || null); });

// ---------- years: everything before 2000 in one slot, then one slot per year ----------
const [Y0, Y1] = O.span, CUT = 2000, SLOTS = [[Y0, CUT - 1]];
for (let y = CUT; y <= Y1; y++) SLOTS.push([y, y]);
const slotOf = (y) => y < CUT ? 0 : y - CUT + 1;
const y0 = $("y0"), y1 = $("y1"), ticks = $("ticks"), vt = $("vt");
[y0, y1].forEach((el, i) => { el.min = 0; el.max = SLOTS.length - 1; el.step = 1; el.value = i ? SLOTS.length - 1 : 0; });
const bySlot = () => { const by = SLOTS.map(() => []); O.studies.forEach((s) => by[slotOf(s.y)].push(s)); return by; };
function drawYears() {
  const a = +y0.value, b = +y1.value, full = a === 0 && b === SLOTS.length - 1, by = bySlot();
  // phone: horizontal bar
  const w = ticks.clientWidth || 300, n = SLOTS.length, xs = (i) => (i + 0.5) / n * w;
  let h = `<line x1="0" x2="${w}" y1="29" y2="29" stroke="var(--line)"/>`;
  SLOTS.forEach((sl, i) => { if (i === 0 || (sl[0] % 10 === 0 && sl[0] > CUT)) h += `<text x="${xs(i)}" y="41" text-anchor="${i ? "middle" : "start"}" font-size="9.5" fill="var(--fog)">${i ? sl[0] : "PRE"}</text>`; });
  by.forEach((list, i) => { const x = xs(i), on = i >= a && i <= b; list.forEach((s, j) => { const col = j % 3, row = Math.floor(j / (i ? 1 : 3)); h += `<circle cx="${i ? x : x - 5 + col * 5}" cy="${25 - row * 4.4}" r="1.9" fill="${O.colour(s.tp[0])}" opacity="${on ? 1 : 0.16}"/>`; }); });
  ticks.innerHTML = h; $("ly0").textContent = a ? String(SLOTS[a][0]) : "Pre-2K"; $("ly1").textContent = String(SLOTS[b][1]);
  // desktop: vertical column, newest at the top
  vt.classList.toggle("ranged", !full); $("vall").hidden = full;
  vt.innerHTML = SLOTS.map((_, i) => SLOTS.length - 1 - i).map((i) => {
    const list = by[i], lab = i === 0 ? "Pre-2K" : SLOTS[i][0];
    return `<div class="vr${i >= a && i <= b ? " on" : ""}${list.length ? "" : " empty"}" data-i="${i}"><span class="vy">${list.length ? lab : ""}</span><span class="vd">${list.map((s) => `<button class="dt${O.isOn(s) ? "" : " off"}${s === O.state.sel ? " sel" : ""}" data-s="${O.studies.indexOf(s)}" style="--c:${O.colour(s.tp[0])}" aria-label="${esc(s.yl + ", " + s.t)}"></button>`).join("")}</span></div>`;
  }).join("");
}
const setRange = (i, j) => { y0.value = Math.min(i, j); y1.value = Math.max(i, j); O.years(SLOTS[+y0.value][0], SLOTS[+y1.value][1]); drawYears(); drawBug(); };
[y0, y1].forEach((el) => el.addEventListener("input", () => setRange(+y0.value, +y1.value)));
$("vall").addEventListener("click", () => setRange(0, SLOTS.length - 1));
{
  let drag = null;
  vt.addEventListener("pointerdown", (e) => {
    const dt = e.target.closest(".dt"); if (dt) { O.select(O.studies[+dt.dataset.s]); return; }
    const r = e.target.closest(".vr"); if (!r) return;
    const i = +r.dataset.i; drag = { i, moved: false, single: +y0.value === i && +y1.value === i }; setRange(i, i); e.preventDefault();
  });
  addEventListener("pointermove", (e) => {
    if (!drag) { const dt = e.target.closest && e.target.closest(".dt"); if (dt && !O.state.sel) showCard(O.studies[+dt.dataset.s]); return; }
    const r = document.elementFromPoint(e.clientX, e.clientY)?.closest(".vr"); if (r && +r.dataset.i !== drag.i) { drag.moved = true; setRange(drag.i, +r.dataset.i); }
  });
  addEventListener("pointerup", () => { if (drag && !drag.moved && drag.single) setRange(0, SLOTS.length - 1); drag = null; });
}
new ResizeObserver(drawYears).observe(ticks);

// ---------- rail: search + topics ----------
const tlist = $("tlist"), res = $("res"), q = $("q");
const listBtn = O.KEYS.map((k) => { const li = document.createElement("li"), b = document.createElement("button"); b.style.setProperty("--c", O.colour(k)); b.innerHTML = `<i></i>${esc(NAME[k])}`; b.onclick = () => O.topic(k); li.appendChild(b); tlist.appendChild(li); return b; });
// The same search as the Study Database (study-search.js): results name the co-author that was found, and the last row opens the full table there.
const qx = $("qx");
function runSearch() {
  const term = q.value.trim(), hits = O.search(q.value);
  if (qx) qx.hidden = !q.value;
  res.innerHTML = !term ? "" : hits.length ? hits.slice().reverse().map((s) => {
    const who = GRP_SEARCH.matchedAuthors(s.rec, term);
    return `<li><button data-s="${O.studies.indexOf(s)}" style="--c:${O.colour(s.tp[0])}"><em>${esc(s.yl)} · ${esc(who.length ? who.join(", ") : s.a)}</em>${esc(s.t)}</button></li>`;
  }).join("") + ($("db-tab") ? `<li><button class="all" data-db>Open in the Study Database →</button></li>` : "") : `<li class="none">No studies match.</li>`;
  drawYears(); drawBug();
}
q.addEventListener("input", runSearch);
q.addEventListener("keydown", (e) => { if (e.key === "Escape" && q.value) { q.value = ""; runSearch(); } });
if (qx) qx.addEventListener("click", () => { q.value = ""; runSearch(); q.focus(); });
res.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (!b.hasAttribute("data-db")) { O.select(O.studies[+b.dataset.s]); return; }
  const db = document.getElementById("q"); $("db-tab").click(); db.value = q.value.trim(); db.dispatchEvent(new Event("input")); db.focus();
});

// ---------- filter chip (Goldy, 2026-12-18: the always-on score bug had no function) ----------
// Hidden until something is filtered; then the slanted chip names the topic, years and search, and its × puts the whole globe back.
const bug = $("bug"); bug.classList.add("pe");
function drawBug() {
  const k = O.state.hotTopic, a = +y0.value, b = +y1.value, full = a === 0 && b === SLOTS.length - 1, term = q.value.trim();
  const segs = [];
  if (k) segs.push(`<span class="b-t" style="--c:${O.colour(k)}">${esc(NAME[k])}</span>`);
  if (!full) segs.push(`<span class="b-y">${a === b ? SLOTS[a][0] : SLOTS[a][0] + "–" + SLOTS[b][1]}</span>`);
  if (term) segs.push(`<span class="b-y">“${esc(term.length > 24 ? term.slice(0, 23) + "…" : term)}”</span>`);
  bug.hidden = !segs.length;
  bug.innerHTML = segs.length ? segs.join("") + `<button type="button" class="b-x" aria-label="Clear filters and show every study">× Clear</button>` : "";
}
bug.addEventListener("click", (e) => {
  if (!e.target.closest(".b-x")) return;
  q.value = ""; res.innerHTML = ""; if (qx) qx.hidden = true; O.reset(); setRange(0, SLOTS.length - 1); drawYears(); drawBug();
});
O.ev.addEventListener("topic", (e) => { O.KEYS.forEach((kk, i) => listBtn[i].classList.toggle("hot", kk === e.detail)); drawYears(); drawBug(); });
O.ev.addEventListener("select", drawYears);
$("zin").onclick = () => O.zoom(0.8); $("zout").onclick = () => O.zoom(1.25);

// ---------- every frame: reticle and leader line ----------
const zi = $("zi");
O.ev.addEventListener("frame", () => {
  const g = O.globe();
  zi.style.top = (1 - (Math.log(g.dist) - Math.log(1.55)) / (Math.log(7.5) - Math.log(1.55))) * 88 + "px";
  if (!shown) return;
  const p = scr(shown.pos); ret.style.left = p.x + "px"; ret.style.top = p.y + "px"; ret.style.visibility = p.facing > 0 ? "visible" : "hidden";
  const cr = card.getBoundingClientRect(), sr = stage.getBoundingClientRect(), cx = cr.left - sr.left + 70, cy = cr.top - sr.top;
  leader.setAttribute("d", p.facing > 0 ? `M${p.x},${p.y} L${cx},${cy - 24} L${cx},${cy}` : "");
});
drawYears(); drawBug();

// research.html#study-12 opens on that study (Breakdowns link here; the number is the study's "i" in data.js)
const fromHash = () => { const m = /^#study-(\d+)$/.exec(location.hash), s = m && O.studies.find((r) => r.id === +m[1]); if (!s) return; O.select(s); stage.scrollIntoView({ block: "end" }); };
addEventListener("hashchange", fromHash); fromHash();
