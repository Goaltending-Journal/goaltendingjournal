/* HUD for the Master Oracle 3D preview. Shared parts: lock-on reticle with a leader line to the study card, a year scrubber,
   zoom controls and key hints. ?hud=a adds the flight deck (corner brackets, heading readout, a topic dial that tracks each
   region round the rim); ?hud=b adds a glass side panel (topic list and search); ?hud=c adds an orbit ring of nine topic arcs
   that follows the globe as it turns. No text ever sits on the globe itself. */
const O = window.GRP_ORACLE3D, $ = (id) => document.getElementById(id), stage = $("o3-stage");
const hud = new URLSearchParams(location.search).get("hud") || "a";
stage.dataset.hud = /^[abc]$/.test(hud) ? hud : "a";
document.querySelectorAll(".sw a").forEach((a) => { if (a.getAttribute("href") === "?hud=" + stage.dataset.hud) a.setAttribute("aria-current", "page"); });
const NAME = Object.fromEntries(O.TOPICS), SHORT = { hip: "Hip & Groin", inj: "Injury", eq: "Equipment", vis: "Vision", phy: "Physiology", bio: "Movement", psy: "Psychology", dev: "Coaching", stats: "Analytics" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- card + reticle ----------
const card = $("card"), ret = $("ret"), leader = document.querySelector("#leader path");
let shown = null;
function showCard(s) {
  shown = s;
  if (!s) { card.classList.remove("on"); ret.classList.remove("on"); leader.setAttribute("d", ""); return; }
  const c = O.colour(s.tp[0]); stage.style.setProperty("--rc", c);
  const href = s.doi ? "https://doi.org/" + s.doi : s.link || (s.pmid ? "https://pubmed.ncbi.nlm.nih.gov/" + s.pmid + "/" : null);
  card.innerHTML = `<div class="yr">${esc(s.yl)}</div><h3>${esc(s.t)}</h3><div class="by">${esc(s.a)}${s.j ? " · " + esc(s.j) : ""}</div>
    <div class="tg">${s.tp.map((k) => `<span style="--c:${O.colour(k)}">${esc(NAME[k])}</span>`).join("")}${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">Open study ↗</a>` : ""}</div>`;
  card.classList.add("on"); ret.classList.remove("on"); void ret.offsetWidth; ret.classList.add("on");
}
O.ev.addEventListener("select", (e) => showCard(e.detail || null));
O.ev.addEventListener("hover", (e) => { if (!O.state.sel) showCard(e.detail || null); });

// ---------- scrubber ----------
const [Y0, Y1] = O.span, y0 = $("y0"), y1 = $("y1"), ticks = $("ticks");
[y0, y1].forEach((el, i) => { el.min = Y0; el.max = Y1; el.step = 1; el.value = i ? Y1 : Y0; });
function drawTicks() {
  const w = ticks.clientWidth || 600, span = Math.max(1, Y1 - Y0), by = {};
  O.studies.forEach((s) => { (by[s.y] = by[s.y] || []).push(s); });
  let h = `<line x1="0" x2="${w}" y1="29" y2="29" stroke="var(--line)"/>`;
  for (let y = Math.ceil(Y0 / 10) * 10; y <= Y1; y += 10) { const x = (y - Y0) / span * w; h += `<line x1="${x}" x2="${x}" y1="22" y2="29" stroke="var(--line)"/><text x="${x + 3}" y="26" font-size="9" fill="var(--fog)">${y}</text>`; }
  Object.entries(by).forEach(([y, list]) => { const x = (y - Y0) / span * w; const on = y >= +y0.value && y <= +y1.value; list.forEach((s, j) => { h += `<circle cx="${x}" cy="${18 - j * 4.2}" r="1.9" fill="${O.colour(s.tp[0])}" opacity="${on ? 1 : 0.18}"/>`; }); });
  ticks.innerHTML = h;
  $("ly0").textContent = y0.value; $("ly1").textContent = y1.value;
}
function onYears() { if (+y0.value > +y1.value) { const t = y0.value; y0.value = y1.value; y1.value = t; } O.years(+y0.value, +y1.value); drawTicks(); }
y0.addEventListener("input", onYears); y1.addEventListener("input", onYears);
new ResizeObserver(drawTicks).observe(ticks);

// ---------- zoom ----------
$("zin").onclick = () => O.zoom(0.8); $("zout").onclick = () => O.zoom(1.25);

// ---------- A: topic dial ----------
const dial = $("dial"), dialRing = $("dialring"), dialSvg = $("dialsvg");
const dialBtn = O.KEYS.map((k, i) => { const b = document.createElement("button"); b.className = "pe"; b.style.setProperty("--c", O.colour(k)); b.textContent = `${i + 1} ${SHORT[k]}`; b.onclick = () => O.topic(k); dial.appendChild(b); return b; });
const dialLines = O.KEYS.map((k) => { const l = document.createElementNS("http://www.w3.org/2000/svg", "line"); l.setAttribute("stroke", O.colour(k)); dialSvg.appendChild(l); return l; });

// ---------- B: side panel ----------
const tlist = $("tlist"), res = $("res"), q = $("q");
const listBtn = O.KEYS.map((k) => { const li = document.createElement("li"), b = document.createElement("button"); b.style.setProperty("--c", O.colour(k)); b.textContent = NAME[k]; b.onclick = () => O.topic(k); li.appendChild(b); tlist.appendChild(li); return b; });
q.addEventListener("input", () => {
  const hits = O.search(q.value); drawTicks();
  res.innerHTML = q.value.trim() ? hits.slice(0, 30).map((s, i) => `<li><button data-i="${O.studies.indexOf(s)}" style="--c:${O.colour(s.tp[0])}">${esc(s.yl)} · ${esc(s.t)}</button></li>`).join("") : "";
});
res.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) O.select(O.studies[+b.dataset.i]); });

// ---------- C: orbit ring ----------
const ring = $("ring"), track = $("ringtrack");
const segs = O.KEYS.map((k, i) => {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path"), t = document.createElementNS("http://www.w3.org/2000/svg", "text");
  p.setAttribute("class", "seg"); p.setAttribute("stroke", O.colour(k)); t.setAttribute("fill", O.colour(k)); t.textContent = SHORT[k];
  p.addEventListener("click", () => O.topic(k)); t.addEventListener("click", () => O.topic(k)); ring.append(p, t); return { p, t };
});

O.ev.addEventListener("topic", (e) => { const k = e.detail; O.KEYS.forEach((kk, i) => { dialBtn[i].classList.toggle("hot", kk === k); listBtn[i].classList.toggle("hot", kk === k); segs[i].p.classList.toggle("hot", kk === k); }); drawTicks(); });

// ---------- every frame ----------
const head = $("head"), zi = $("zi");
O.ev.addEventListener("frame", () => {
  const g = O.globe(), mode = stage.dataset.hud;
  // reticle + leader to the card
  if (shown) {
    const p = O.screen(shown.pos); ret.style.left = p.x + "px"; ret.style.top = p.y + "px"; ret.style.visibility = p.facing > 0 ? "visible" : "hidden";
    const cr = card.getBoundingClientRect(), sr = stage.getBoundingClientRect(), cx = mode === "b" ? cr.left - sr.left : cr.right - sr.left, cy = cr.top - sr.top + 18;
    leader.setAttribute("d", p.facing > 0 ? `M${p.x},${p.y} L${(p.x + cx) / 2},${cy} L${cx},${cy}` : "");
  }
  zi.style.top = (1 - (Math.log(g.dist) - Math.log(1.55)) / (Math.log(7.5) - Math.log(1.55))) * 88 + "px";
  if (mode === "a") {
    const hd = O.heading(); head.innerHTML = `<b>MASTER ORACLE</b><br>LAT ${hd.lat.toFixed(1).padStart(6)}°  LON ${hd.lon.toFixed(1).padStart(6)}°<br>RANGE ${(g.dist).toFixed(2)} · ${O.state.hotTopic ? NAME[O.state.hotTopic].toUpperCase() : "ALL TOPICS"}`;
    dialRing.setAttribute("cx", g.x); dialRing.setAttribute("cy", g.y); dialRing.setAttribute("r", g.r * 1.3);
    O.REG.forEach((R, i) => {
      const p = O.screen(R.c), dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      const vis = 0.25 + 0.75 * Math.max(0, p.facing), r0 = g.r * 1.3, r1 = g.r * 1.3 + 10, rl = g.r * 1.3 + 16;
      let lx = g.x + ux * rl + (ux > 0.2 ? 1 : ux < -0.2 ? -1 : 0) * 50, ly = g.y + uy * rl;
      R._lx = lx; R._ly = ly; dialBtn[i].style.opacity = vis;
      const L = dialLines[i]; L.setAttribute("x1", g.x + ux * r0); L.setAttribute("y1", g.y + uy * r0); L.setAttribute("x2", g.x + ux * r1); L.setAttribute("y2", g.y + uy * r1); L.setAttribute("opacity", vis);
    });
    unclash(O.REG.map((R, i) => ({ R, el: dialBtn[i] })));
  } else if (mode === "c") {
    const rr = g.r * 1.32; track.setAttribute("cx", g.x); track.setAttribute("cy", g.y); track.setAttribute("r", rr);
    O.REG.forEach((R, i) => {
      const p = O.screen(R.c), a = Math.atan2(p.y - g.y, p.x - g.x), half = 0.13 + 0.12 * Math.max(0, p.facing), vis = 0.3 + 0.7 * Math.max(0, p.facing);
      const x1 = g.x + Math.cos(a - half) * rr, y1 = g.y + Math.sin(a - half) * rr, x2 = g.x + Math.cos(a + half) * rr, y2 = g.y + Math.sin(a + half) * rr;
      segs[i].p.setAttribute("d", `M${x1},${y1} A${rr},${rr} 0 0 1 ${x2},${y2}`); segs[i].p.setAttribute("opacity", vis);
      const lr = rr + 18, tx = g.x + Math.cos(a) * lr, ty = g.y + Math.sin(a) * lr;
      R._lx = tx; R._ly = ty + 4; R._a = a; segs[i].t.setAttribute("text-anchor", Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle"); segs[i].t.setAttribute("opacity", vis);
    });
    const L = O.REG.map((R, i) => ({ R, x: R._lx, y: R._ly })); for (let pass = 0; pass < 4; pass++) for (const a of L) for (const b of L) if (a !== b && Math.abs(a.x - b.x) < 110 && Math.abs(a.y - b.y) < 15) { const d = (15 - Math.abs(a.y - b.y)) / 2 * (a.y <= b.y ? -1 : 1); a.y += d; b.y -= d; }
    L.forEach((l, i) => { segs[i].t.setAttribute("x", l.x); segs[i].t.setAttribute("y", l.y); });
  }
});
// keep dial labels from sitting on top of each other
function unclash(list) {
  const L = list.map((o) => ({ ...o, x: o.R._lx, y: o.R._ly }));
  for (let pass = 0; pass < 4; pass++) for (const a of L) for (const b of L) if (a !== b && Math.abs(a.x - b.x) < 120 && Math.abs(a.y - b.y) < 17) { const d = (17 - Math.abs(a.y - b.y)) / 2 * (a.y <= b.y ? -1 : 1); a.y += d; b.y -= d; }
  L.forEach((l) => { l.el.style.left = l.x + "px"; l.el.style.top = l.y + "px"; });
}
drawTicks();
