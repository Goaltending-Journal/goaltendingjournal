/* HUD for the Master Oracle 3D preview. ?hud= picks the style:
   b  Glass rail: the Oracles' left rail (search, topics, matching studies) beside the globe, study card on the right.
   d  Crease: the rail, plus a goal crease under the globe split into nine topic wedges (the Key Topics "Crease Arcs");
      the wedge facing you glows as the globe turns, and clicking one flies there.
   e  Broadcast: the rail, plus a score bug for the current view and the study shown as a broadcast lower third.
   a, c  Earlier round (Flight deck, Orbit ring), kept for comparison.
   Shared: lock-on reticle with a leader line to the card, a year bar (studies before 2000 share one slot so the
   recent years get room), zoom controls. No text ever sits on the globe itself. */
const O = window.GRP_ORACLE3D, $ = (id) => document.getElementById(id), stage = $("o3-stage"), cv = $("o3-canvas");
const hud = new URLSearchParams(location.search).get("hud") || "e";
stage.dataset.hud = /^[abcde]$/.test(hud) ? hud : "e";
const RAIL = /[bde]/.test(stage.dataset.hud);
if (RAIL) {
  stage.dataset.rail = "";
  // the year bar lives in the rail, under Research Topics
  // search results sit under the search box; the years run down the rail under Research Topics
  const side = document.querySelector(".side"), h = document.createElement("h4"); h.innerHTML = `Years <button id="vall" hidden>All years</button>`;
  side.insertBefore($("res"), side.querySelector("h4")); side.append(h, document.querySelector(".scrub"));
  const vt = document.createElement("div"); vt.id = "vt"; side.append(vt);
}
document.querySelectorAll(".sw a").forEach((a) => { if (a.getAttribute("href") === "?hud=" + stage.dataset.hud) a.setAttribute("aria-current", "page"); });
const NAME = Object.fromEntries(O.TOPICS), SHORT = { hip: "Hip & Groin", inj: "Injury", eq: "Equipment", vis: "Vision", phy: "Physiology", bio: "Movement", psy: "Psychology", dev: "Coaching", stats: "Analytics" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const NS = "http://www.w3.org/2000/svg", mk = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
// canvas coordinates -> HUD (stage) coordinates
const scr = (v) => { const p = O.screen(v); p.x += cv.offsetLeft; p.y += cv.offsetTop; return p; };
const glb = () => { const g = O.globe(); g.x += cv.offsetLeft; g.y += cv.offsetTop; return g; };
if (stage.dataset.hud === "d") { O.lift(0.09); O.zoom(1.12); }

// ---------- card + reticle ----------
const card = $("card"), ret = $("ret"), leader = document.querySelector("#leader path");
let shown = null;
const hrefOf = (s) => s.doi ? "https://doi.org/" + s.doi : s.link || (s.pmid ? "https://pubmed.ncbi.nlm.nih.gov/" + s.pmid + "/" : null);
function showCard(s) {
  shown = s;
  if (!s) { card.classList.remove("on"); ret.classList.remove("on"); leader.setAttribute("d", ""); return; }
  stage.style.setProperty("--rc", O.colour(s.tp[0]));
  const href = hrefOf(s), tags = s.tp.map((k) => `<span style="--c:${O.colour(k)}">${esc(NAME[k])}</span>`).join("");
  const open = href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">Open study ↗</a>` : "";
  card.innerHTML = stage.dataset.hud === "e"
    ? `<div class="lt-y"><small>${esc(NAME[s.tp[0]])}</small><b>${esc(s.yl)}</b></div><div class="lt-b"><h3>${esc(s.t)}</h3><div class="by">${esc(s.a)}${s.j ? " · " + esc(s.j) : ""}</div><div class="tg">${tags}${open}</div></div>`
    : `<div class="yr">${esc(s.yl)}</div><h3>${esc(s.t)}</h3><div class="by">${esc(s.a)}${s.j ? " · " + esc(s.j) : ""}</div><div class="tg">${tags}${open}</div>`;
  card.classList.add("on"); ret.classList.remove("on"); void ret.offsetWidth; ret.classList.add("on");
}
O.ev.addEventListener("select", (e) => showCard(e.detail || null));
O.ev.addEventListener("hover", (e) => { if (!O.state.sel) showCard(e.detail || null); });

// ---------- year bar: everything before 2000 in one slot, then one slot per year ----------
const [Y0, Y1] = O.span, CUT = 2000, SLOTS = [[Y0, CUT - 1]];
for (let y = CUT; y <= Y1; y++) SLOTS.push([y, y]);
const slotOf = (y) => y < CUT ? 0 : y - CUT + 1;
const y0 = $("y0"), y1 = $("y1"), ticks = $("ticks");
[y0, y1].forEach((el, i) => { el.min = 0; el.max = SLOTS.length - 1; el.step = 1; el.value = i ? SLOTS.length - 1 : 0; });
const lbl = (i) => i === 0 ? "Before 2000" : String(SLOTS[i][0]);
function drawTicks() {
  const w = ticks.clientWidth || 600, n = SLOTS.length, xs = (i) => (i + 0.5) / n * w, by = SLOTS.map(() => []);
  O.studies.forEach((s) => by[slotOf(s.y)].push(s));
  let h = `<line x1="0" x2="${w}" y1="29" y2="29" stroke="var(--line)"/>`;
  SLOTS.forEach((sl, i) => { if (i === 0 || (sl[0] % (RAIL ? 10 : 5) === 0 && sl[0] > CUT)) h += `<text x="${xs(i)}" y="41" text-anchor="${i === 0 ? "start" : "middle"}" font-size="9.5" fill="var(--fog)">${i === 0 ? (RAIL ? "PRE" : "PRE-2000") : sl[0]}</text>`; });
  h += `<line x1="${(xs(0) + xs(1)) / 2}" x2="${(xs(0) + xs(1)) / 2}" y1="4" y2="31" stroke="var(--line)" stroke-dasharray="2 3"/>`;
  const a = +y0.value, b = +y1.value;
  by.forEach((list, i) => { const on = i >= a && i <= b, x = xs(i); list.forEach((s, j) => { const col = j % 3, row = Math.floor(j / (i === 0 ? 3 : 1)); h += `<circle cx="${i === 0 ? x - 5 + col * 5 : x}" cy="${25 - row * 4.4}" r="1.9" fill="${O.colour(s.tp[0])}" opacity="${on ? 1 : 0.16}"/>`; }); });
  ticks.innerHTML = h;
  $("ly0").textContent = lbl(a); $("ly1").textContent = String(SLOTS[b][1]);
  drawV();
}
// ---------- vertical year column (rail): newest at the top, one row per year, a dot per study ----------
function drawV() {
  const vt = $("vt"); if (!vt) return;
  const a = +y0.value, b = +y1.value, full = a === 0 && b === SLOTS.length - 1, by = SLOTS.map(() => []);
  O.studies.forEach((s) => by[slotOf(s.y)].push(s));
  vt.classList.toggle("ranged", !full); $("vall").hidden = full;
  vt.innerHTML = SLOTS.map((_, i) => SLOTS.length - 1 - i).map((i) => {
    const n = by[i].length, lab = i === 0 ? "Pre-2000" : SLOTS[i][0];
    return `<div class="vr${i >= a && i <= b ? " on" : ""}${n ? "" : " empty"}" data-i="${i}"><span class="vy">${n || SLOTS[i][0] % 5 === 0 ? lab : ""}</span><span class="vd">${by[i].map((s) => `<button class="dt${O.isOn(s) ? "" : " off"}${s === O.state.sel ? " sel" : ""}" data-s="${O.studies.indexOf(s)}" style="--c:${O.colour(s.tp[0])}" aria-label="${esc(s.yl + ", " + s.t)}"></button>`).join("")}</span></div>`;
  }).join("");
}
{
  let drag = null;
  const setRange = (i, j) => { y0.value = Math.min(i, j); y1.value = Math.max(i, j); onYears(); drawBug(); };
  document.addEventListener("pointerdown", (e) => {
    const dt = e.target.closest("#vt .dt"); if (dt) { O.select(O.studies[+dt.dataset.s]); return; }
    const r = e.target.closest("#vt .vr"); if (!r) return;
    const i = +r.dataset.i, single = +y0.value === i && +y1.value === i;
    drag = { i, moved: false, single }; setRange(i, i); e.preventDefault();
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) { const dt = e.target.closest && e.target.closest("#vt .dt"); if (dt && !O.state.sel) showCard(O.studies[+dt.dataset.s]); return; }
    const r = document.elementFromPoint(e.clientX, e.clientY)?.closest("#vt .vr"); if (r && +r.dataset.i !== drag.i) { drag.moved = true; setRange(drag.i, +r.dataset.i); }
  });
  document.addEventListener("pointerup", () => { if (drag && !drag.moved && drag.single) setRange(0, SLOTS.length - 1); drag = null; });
  document.addEventListener("click", (e) => { if (e.target.id === "vall") setRange(0, SLOTS.length - 1); });
  O.ev.addEventListener("select", drawV);
}
function onYears() { if (+y0.value > +y1.value) { const t = y0.value; y0.value = y1.value; y1.value = t; } O.years(SLOTS[+y0.value][0], SLOTS[+y1.value][1]); drawTicks(); }
y0.addEventListener("input", onYears); y1.addEventListener("input", onYears);
new ResizeObserver(drawTicks).observe(ticks);

$("zin").onclick = () => O.zoom(0.8); $("zout").onclick = () => O.zoom(1.25);

// ---------- rail (b, d, e): search, topics, matching studies ----------
const tlist = $("tlist"), res = $("res"), q = $("q");
const listBtn = O.KEYS.map((k) => { const li = document.createElement("li"), b = document.createElement("button"); b.style.setProperty("--c", O.colour(k)); b.innerHTML = `<i></i>${esc(NAME[k])}`; b.onclick = () => O.topic(k); li.appendChild(b); tlist.appendChild(li); return b; });
function results() {
  const hits = O.search(q.value), any = q.value.trim();
  res.innerHTML = any ? hits.slice().reverse().slice(0, 40).map((s) => `<li><button data-i="${O.studies.indexOf(s)}" style="--c:${O.colour(s.tp[0])}"><em>${esc(s.yl)}</em>${esc(s.t)}</button></li>`).join("") : "";
  drawTicks();
}
q.addEventListener("input", results);
res.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) O.select(O.studies[+b.dataset.i]); });

// ---------- a: topic dial; c: orbit ring (earlier round) ----------
const dial = $("dial"), dialRing = $("dialring"), dialSvg = $("dialsvg");
const dialBtn = O.KEYS.map((k, i) => { const b = document.createElement("button"); b.className = "pe"; b.style.setProperty("--c", O.colour(k)); b.textContent = `${i + 1} ${SHORT[k]}`; b.onclick = () => O.topic(k); dial.appendChild(b); return b; });
const dialLines = O.KEYS.map((k) => { const l = mk("line", { stroke: O.colour(k) }); dialSvg.appendChild(l); return l; });
const ring = $("ring"), track = $("ringtrack");
const segs = O.KEYS.map((k) => { const p = mk("path", { class: "seg", stroke: O.colour(k) }), t = mk("text", { fill: O.colour(k) }); t.textContent = SHORT[k]; p.addEventListener("click", () => O.topic(k)); t.addEventListener("click", () => O.topic(k)); ring.append(p, t); return { p, t }; });

// ---------- d: the crease ----------
const crease = $("crease"), CR = 150, CX = 180, CY = 168, GAP = 0.018;
const wedges = O.KEYS.map((k, i) => {
  const a0 = Math.PI + i * Math.PI / 9 + GAP, a1 = Math.PI + (i + 1) * Math.PI / 9 - GAP, r0 = 46, mid = (a0 + a1) / 2;
  const P = (r, a) => `${(CX + Math.cos(a) * r).toFixed(1)},${(CY + Math.sin(a) * r).toFixed(1)}`;
  const g = mk("g", { class: "wd", style: `--wc:${O.colour(k)};--dx:${(Math.cos(mid) * 7).toFixed(1)}px;--dy:${(Math.sin(mid) * 7).toFixed(1)}px`, tabindex: 0, role: "button", "aria-label": NAME[k] });
  g.append(mk("path", { d: `M${P(r0, a0)} L${P(CR, a0)} A${CR},${CR} 0 0 1 ${P(CR, a1)} L${P(r0, a1)} A${r0},${r0} 0 0 0 ${P(r0, a0)}Z`, fill: O.colour(k) }));
  const t = mk("text", { x: (CX + Math.cos(mid) * (CR + 14)).toFixed(1), y: (CY + Math.sin(mid) * (CR + 14) + 3).toFixed(1), "text-anchor": Math.cos(mid) > 0.25 ? "start" : Math.cos(mid) < -0.25 ? "end" : "middle", class: "cl" });
  t.textContent = SHORT[k]; g.append(t);
  g.addEventListener("click", () => O.topic(k)); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); O.topic(k); } });
  crease.append(g); return g;
});
crease.append(mk("line", { x1: CX - CR - 30, x2: CX + CR + 30, y1: CY + 1, y2: CY + 1, class: "gl" }));
crease.setAttribute("viewBox", "-60 0 480 176");

// ---------- e: score bug ----------
const bug = $("bug");
function drawBug() {
  const k = O.state.hotTopic, a = SLOTS[+y0.value][0], b = SLOTS[+y1.value][1];
  bug.innerHTML = `<span class="b-grp">GRP</span><span class="b-t" style="--c:${k ? O.colour(k) : "var(--crease)"}">${k ? esc(NAME[k]) : "All topics"}</span><span class="b-y">${+y0.value === 0 ? "To " + b : a + "–" + b}</span>`;
}

O.ev.addEventListener("topic", (e) => {
  const k = e.detail;
  O.KEYS.forEach((kk, i) => { const on = kk === k; dialBtn[i].classList.toggle("hot", on); listBtn[i].classList.toggle("hot", on); segs[i].p.classList.toggle("hot", on); wedges[i].classList.toggle("hot", on); });
  crease.classList.toggle("focus", !!k); results(); drawBug();
});
[y0, y1].forEach((el) => el.addEventListener("input", drawBug));

// ---------- every frame ----------
const head = $("head"), zi = $("zi");
let near = -1;
O.ev.addEventListener("frame", () => {
  const g = glb(), mode = stage.dataset.hud;
  if (shown) {
    const p = scr(shown.pos); ret.style.left = p.x + "px"; ret.style.top = p.y + "px"; ret.style.visibility = p.facing > 0 ? "visible" : "hidden";
    const cr = card.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    if (mode === "e") { const cx = cr.left - sr.left + 70, cy = cr.top - sr.top; leader.setAttribute("d", p.facing > 0 ? `M${p.x},${p.y} L${cx},${cy - 24} L${cx},${cy}` : ""); }
    else { const cx = RAIL ? cr.left - sr.left : cr.right - sr.left, cy = cr.top - sr.top + 18; leader.setAttribute("d", p.facing > 0 ? `M${p.x},${p.y} L${(p.x + cx) / 2},${cy} L${cx},${cy}` : ""); }
  }
  zi.style.top = (1 - (Math.log(g.dist) - Math.log(1.55)) / (Math.log(7.5) - Math.log(1.55))) * 88 + "px";
  if (mode === "d") {
    let best = -1, bf = 0.55; O.REG.forEach((R, i) => { const f = scr(R.c).facing; if (f > bf) { bf = f; best = i; } });
    if (best !== near) { if (near >= 0) wedges[near].classList.remove("near"); if (best >= 0) wedges[best].classList.add("near"); near = best; }
  } else if (mode === "a") {
    const hd = O.heading(); head.innerHTML = `<b>MASTER ORACLE</b><br>LAT ${hd.lat.toFixed(1).padStart(6)}°  LON ${hd.lon.toFixed(1).padStart(6)}°<br>RANGE ${(g.dist).toFixed(2)} · ${O.state.hotTopic ? NAME[O.state.hotTopic].toUpperCase() : "ALL TOPICS"}`;
    dialRing.setAttribute("cx", g.x); dialRing.setAttribute("cy", g.y); dialRing.setAttribute("r", g.r * 1.3);
    const L = O.REG.map((R, i) => {
      const p = scr(R.c), dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, vis = 0.25 + 0.75 * Math.max(0, p.facing), r0 = g.r * 1.3, rl = r0 + 16;
      const ln = dialLines[i]; ln.setAttribute("x1", g.x + ux * r0); ln.setAttribute("y1", g.y + uy * r0); ln.setAttribute("x2", g.x + ux * (r0 + 10)); ln.setAttribute("y2", g.y + uy * (r0 + 10)); ln.setAttribute("opacity", vis);
      dialBtn[i].style.opacity = vis; return { el: dialBtn[i], x: g.x + ux * rl + (ux > 0.2 ? 1 : ux < -0.2 ? -1 : 0) * 50, y: g.y + uy * rl };
    });
    unclash(L, 120, 17); L.forEach((l) => { l.el.style.left = l.x + "px"; l.el.style.top = l.y + "px"; });
  } else if (mode === "c") {
    const rr = g.r * 1.32; track.setAttribute("cx", g.x); track.setAttribute("cy", g.y); track.setAttribute("r", rr);
    const L = O.REG.map((R, i) => {
      const p = scr(R.c), a = Math.atan2(p.y - g.y, p.x - g.x), half = 0.13 + 0.12 * Math.max(0, p.facing), vis = 0.3 + 0.7 * Math.max(0, p.facing);
      segs[i].p.setAttribute("d", `M${g.x + Math.cos(a - half) * rr},${g.y + Math.sin(a - half) * rr} A${rr},${rr} 0 0 1 ${g.x + Math.cos(a + half) * rr},${g.y + Math.sin(a + half) * rr}`); segs[i].p.setAttribute("opacity", vis);
      segs[i].t.setAttribute("text-anchor", Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle"); segs[i].t.setAttribute("opacity", vis);
      return { el: segs[i].t, x: g.x + Math.cos(a) * (rr + 18), y: g.y + Math.sin(a) * (rr + 18) + 4 };
    });
    unclash(L, 110, 15); L.forEach((l) => { l.el.setAttribute("x", l.x); l.el.setAttribute("y", l.y); });
  }
});
// keep labels from sitting on top of each other
function unclash(L, dx, dy) { for (let pass = 0; pass < 4; pass++) for (const a of L) for (const b of L) if (a !== b && Math.abs(a.x - b.x) < dx && Math.abs(a.y - b.y) < dy) { const d = (dy - Math.abs(a.y - b.y)) / 2 * (a.y <= b.y ? -1 : 1); a.y += d; b.y -= d; } }
drawTicks(); drawBug();
