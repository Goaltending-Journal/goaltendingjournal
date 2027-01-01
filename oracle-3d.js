/* Master Oracle 3D (preview, Goldy 2026-12-16): the Master Oracle rebuilt in WebGL so it can turn freely on every axis,
   zoom in close, and fly to any topic or study, with a navigation HUD drawn over it in DOM.
   Same data as the Master Oracle (data.js studies, researchers-data.js people, topics.js colours): every study is one bead of
   light in its topic's region; its height above the glass is its year (older close to the glass, newer further out), so the
   globe reads as time shells when you zoom in. A study filed under two topics throws an arc to its second region. Researchers
   are quiet lights on the glass, joined by faint co-author arcs.
   Runs on the visitor's own graphics card; nothing here needs a server. */
import * as THREE from "./vendor/three/three.module.min.js";

const TOPICS = window.GRJ_TOPICS, KEYS = TOPICS.map((t) => t[0]), KI = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stage = document.getElementById("o3-stage"), cv = document.getElementById("o3-canvas");
const ev = new EventTarget();   // the HUD listens here: "hover", "select", "frame"

// ---------- maths ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const fib = (i, n) => { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; return V(Math.cos(a) * r, y, Math.sin(a) * r); };
function basis(c) { const up = Math.abs(c.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0); const t1 = up.clone().cross(c).normalize(); return [t1, c.clone().cross(t1)]; }
const capP = (c, t1, t2, r, a) => c.clone().addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r).normalize();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);

// ---------- data ----------
const studies = REC.slice().sort((a, b) => a.y - b.y || a.i - b.i).map((r) => ({
  rec: r, id: r.i, y: r.y, yl: r.yl || String(r.y), t: r.t, a: r.a, j: r.j, doi: r.doi, link: r.link, pmid: r.pmid,
  tp: (r.tp || []).filter((k) => k in KI)
})).filter((s) => s.tp.length);
const Y0 = Math.min(...studies.map((s) => s.y)), Y1 = Math.max(...studies.map((s) => s.y));
const people = NETWORK.people.map((p) => ({ id: p.id, name: p.name, org: p.org, n: p.n, k: grjPersonKey(p) }));

// Nine regions spread evenly over the globe (the Master Oracle's layout), each sized to what it holds
const REG = KEYS.map((k, i) => { const c = fib(i, KEYS.length); const [t1, t2] = basis(c); return { k, i, c, t1, t2, r: 0.3 }; });
REG.forEach((R) => {
  const mine = studies.filter((s) => s.tp[0] === R.k);
  R.r = 0.16 + 0.055 * Math.sqrt(mine.length + people.filter((p) => p.k === R.k).length * 0.5);
  mine.forEach((s, j) => {
    s.dir = capP(R.c, R.t1, R.t2, R.r * Math.sqrt((j + 0.5) / mine.length), j * 2.399963 + R.i);
    s.h = 1.035 + 0.24 * ((s.y - Y0) / Math.max(1, Y1 - Y0));
    s.pos = s.dir.clone().multiplyScalar(s.h);
  });
  const pp = people.filter((p) => p.k === R.k).sort((a, b) => b.n - a.n);
  pp.forEach((p, j) => { p.pos = capP(R.c, R.t1, R.t2, R.r * 1.08 * Math.sqrt((j + 0.6) / pp.length), j * 2.399963 + 1.3).multiplyScalar(1.004); });
});

// Semantic layout (oracle-3d-layout.js, built on Goldy's RTX 3090 by tools/build_oracle_layout.py): a local text model read each
// study's abstract (or title and journal) and placed similar studies near each other. Where it is loaded it replaces the topic
// regions above; each topic's region becomes wherever its studies landed, and every study keeps its five closest matches (near).
const LAY = window.GRP_ORACLE3D_LAYOUT, byId = Object.fromEntries(studies.map((s) => [String(s.id), s]));
const SEM = !!(LAY && LAY.dirs);
if (SEM) {
  studies.forEach((s) => { const d = LAY.dirs[String(s.id)]; if (d) { s.dir = V(d[0], d[1], d[2]).normalize(); s.pos = s.dir.clone().multiplyScalar(s.h); } });
  studies.forEach((s) => { s.near = ((LAY.near || {})[String(s.id)] || []).map((i) => byId[String(i)]).filter(Boolean); });
  // Two-way links (Goldy, 2027-01-01): a study also lists every study that names it among its closest matches.
  studies.forEach((s) => { s.also = []; });
  studies.forEach((s) => s.near.forEach((t) => { if (!t.near.includes(s) && !t.also.includes(s)) t.also.push(s); }));
  studies.forEach((s) => s.also.sort((a, b) => a.near.indexOf(s) - b.near.indexOf(s) || b.y - a.y)); // closest first, then newest
  REG.forEach((R) => {
    const mine = studies.filter((s) => s.tp[0] === R.k); if (!mine.length) return;
    const c = mine.reduce((v, s) => v.add(s.dir), V(0, 0, 0)).normalize(); R.c = c; [R.t1, R.t2] = basis(c);
    const d = mine.map((s) => s.dir.distanceTo(c)).sort((a, b) => a - b); R.r = Math.max(0.12, d[Math.floor(d.length * 0.7)] || 0.2);
  });
  // researchers sit among their own studies
  const tkey = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60), sIdx = {};
  REC.forEach((r) => { const s = byId[String(r.i)]; if (!s) return; if (r.doi) sIdx[r.doi.toLowerCase()] = s; sIdx[tkey(r.t)] = s; });
  NETWORK.people.forEach((np, i) => {
    const p = people[i], mine = (np.home || []).map((h) => sIdx[String(h).toLowerCase()] || sIdx[h]).filter(Boolean);
    const base = mine.length ? mine.reduce((v, s) => v.add(s.dir), V(0, 0, 0)).normalize() : REG[KI[p.k]].c;
    const [t1, t2] = basis(base); p.pos = capP(base, t1, t2, 0.03 + 0.04 * ((i * 0.618) % 1), i * 2.399963).multiplyScalar(1.004);
  });
}

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
const world = new THREE.Group(); scene.add(world);
let dark = true, colour = [], jade = new THREE.Color("#4b706a");
function readTheme() {
  const cs = getComputedStyle(document.documentElement);
  dark = cs.colorScheme !== "light" && document.documentElement.dataset.theme !== "light" && (document.documentElement.dataset.theme === "dark" || matchMedia("(prefers-color-scheme: dark)").matches);
  colour = KEYS.map((k) => new THREE.Color(cs.getPropertyValue("--t-" + k).trim() || "#888"));
  jade = new THREE.Color(cs.getPropertyValue("--accent").trim() || "#4b706a");
}
readTheme();

// The glass: a fresnel rim with a faint body, and a graticule
const glassMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uCol: { value: jade }, uBody: { value: 0.05 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uCol; uniform float uBody; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-max(dot(vN,vV),0.),2.6); gl_FragColor = vec4(uCol*(0.5+f*1.3), uBody+f*0.42); }`
});
const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), glassMat); world.add(glass);
{
  const g = [];
  for (let la = -60; la <= 60; la += 30) { const y = Math.sin(la * Math.PI / 180), r = Math.cos(la * Math.PI / 180); for (let a = 0; a < 360; a += 4) { const a1 = a * Math.PI / 180, a2 = (a + 4) * Math.PI / 180; g.push(Math.cos(a1) * r, y, Math.sin(a1) * r, Math.cos(a2) * r, y, Math.sin(a2) * r); } }
  for (let lo = 0; lo < 180; lo += 30) { const l = lo * Math.PI / 180; for (let a = 0; a < 360; a += 4) { const a1 = a * Math.PI / 180, a2 = (a + 4) * Math.PI / 180; g.push(Math.cos(a1) * Math.cos(l), Math.sin(a1), Math.cos(a1) * Math.sin(l), Math.cos(a2) * Math.cos(l), Math.sin(a2), Math.cos(a2) * Math.sin(l)); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(g, 3));
  world.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: jade, transparent: true, opacity: 0.09, depthWrite: false })));
}
// Region rims on the glass
const rimMat = [];
REG.forEach((R) => {
  const pts = []; for (let a = 0; a <= 64; a++) pts.push(capP(R.c, R.t1, R.t2, R.r * 1.18, a / 64 * Math.PI * 2).multiplyScalar(1.002));
  const m = new THREE.LineBasicMaterial({ color: colour[R.i], transparent: true, opacity: 0.22, depthWrite: false }); rimMat.push(m);
  world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m));
});

// Points: one shader for beads and researcher lights
const pointMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uScale: { value: 300 }, uTime: { value: 0 } },
  vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 aCol; varying vec3 vC; varying float vA; uniform float uScale;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = aSize*uScale/(-mv.z); vC = aCol; vA = aAlpha; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 p = gl_PointCoord-0.5; float d = length(p)*2.; if(d>1.) discard;
    float core = smoothstep(0.32,0.,d), halo = pow(1.-d,2.2)*0.55; gl_FragColor = vec4(vC*(core*1.6+halo)+vec3(core*0.35), (core+halo)*vA); }`
});
function pointCloud(list, size) {
  const n = list.length, geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(list.flatMap((o) => [o.pos.x, o.pos.y, o.pos.z]), 3));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(new Array(n).fill(size), 1));
  geo.setAttribute("aAlpha", new THREE.Float32BufferAttribute(new Array(n).fill(1), 1));
  geo.setAttribute("aCol", new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3));
  const m = pointMat(), pts = new THREE.Points(geo, m); world.add(pts); return pts;
}
const beads = pointCloud(studies, 0.085), lights = pointCloud(people, 0.032);

// Stems (glass to bead: the bead's year) and arcs (to a study's second topic; co-author ties between researchers)
function lineSet(segs, op) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(segs.flatMap((s) => s.p), 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(new Array(segs.reduce((a, s) => a + s.p.length, 0)).fill(1), 3));
  const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
  const l = new THREE.LineSegments(geo, m); world.add(l); return l;
}
function arcPts(a, b, lift, n = 40) {
  const out = []; let prev = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n, d = new THREE.Vector3().copy(a).normalize().lerp(b.clone().normalize(), u).normalize();
    const r = THREE.MathUtils.lerp(a.length(), b.length(), u) + Math.sin(u * Math.PI) * lift, p = d.multiplyScalar(r);
    if (prev) out.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p;
  }
  return out;
}
const stemSegs = studies.map((s) => ({ s, p: [s.dir.x * 1.001, s.dir.y * 1.001, s.dir.z * 1.001, s.pos.x, s.pos.y, s.pos.z] }));
const arcSegs = [];
if (SEM) { const seen = new Set(); studies.forEach((s) => s.near.forEach((t) => { const key = [s.id, t.id].sort((x, y) => x - y).join("-"); if (seen.has(key)) return; seen.add(key); arcSegs.push({ s, t, k: s.tp[0], p: arcPts(s.pos, t.pos, 0.05, 28) }); })); }
else studies.forEach((s) => s.tp.slice(1).forEach((k) => { const R = REG[KI[k]]; const tgt = capP(R.c, R.t1, R.t2, R.r * 0.5, s.id * 1.7).multiplyScalar(1.01); arcSegs.push({ s, k, p: arcPts(s.pos, tgt, 0.07) }); }));
const pAt = Object.fromEntries(people.map((p) => [p.id, p]));
const tieSegs = NETWORK.links.map(([a, b]) => [pAt[a], pAt[b]]).filter(([a, b]) => a && b && a.pos && b.pos).map(([a, b]) => ({ a, b, p: arcPts(a.pos, b.pos, 0.06, 24) }));
const stems = lineSet(stemSegs, 0.5), arcs = lineSet(arcSegs, 0.42), ties = lineSet(tieSegs, 0.16);

// ---------- state: filters, hover, selection ----------
const S = { hover: null, sel: null, hotTopic: null, yr: [Y0, Y1], q: "" };
function visible(s) {
  if (s.y < S.yr[0] || s.y > S.yr[1]) return false;
  if (S.hotTopic && !s.tp.includes(S.hotTopic)) return false;
  if (S.q && !GRP_SEARCH.matches(s.rec, S.q)) return false;   // study-search.js: every author, as in the Study Database
  return true;
}
function paint() {
  readTheme();
  const focus = S.sel || S.hover;
  glassMat.uniforms.uCol.value = jade; glassMat.uniforms.uBody.value = dark ? 0.025 : 0.06;
  [beads, lights].forEach((p) => { p.material.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending; });
  [stems, arcs, ties].forEach((l) => { l.material.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending; });
  REG.forEach((R) => { rimMat[R.i].color = colour[R.i]; rimMat[R.i].opacity = S.hotTopic === R.k ? 0.7 : SEM ? 0 : 0.22; });
  const bc = beads.geometry.attributes.aCol.array, ba = beads.geometry.attributes.aAlpha.array, bs = beads.geometry.attributes.aSize.array;
  studies.forEach((s, i) => {
    const c = colour[KI[s.tp[0]]], on = visible(s), me = S.sel === s || S.hover === s;
    const rel = SEM && focus && ((focus.near && focus.near.includes(s)) || (focus.also && focus.also.includes(s))); bc.set([c.r, c.g, c.b], i * 3); ba[i] = on || rel ? 1 : 0.09; bs[i] = me ? 0.17 : rel ? 0.12 : 0.085;
  });
  const lc = lights.geometry.attributes.aCol.array, la = lights.geometry.attributes.aAlpha.array;
  people.forEach((p, i) => { const c = colour[KI[p.k]]; lc.set([c.r, c.g, c.b], i * 3); la[i] = S.hotTopic && S.hotTopic !== p.k ? 0.12 : 0.55; });
  const fill = (line, segs, colOf, aOf) => {
    const a = line.geometry.attributes.color.array; let o = 0;
    segs.forEach((g) => { const c = colOf(g), m = aOf(g); for (let v = 0; v < g.p.length / 3; v++) { a[o++] = c.r * m; a[o++] = c.g * m; a[o++] = c.b * m; } });
    line.geometry.attributes.color.needsUpdate = true;
  };
  fill(stems, stemSegs, (g) => colour[KI[g.s.tp[0]]], (g) => visible(g.s) ? (S.sel === g.s ? 1 : 0.55) : 0.05);
  fill(arcs, arcSegs, (g) => colour[KI[g.k]], (g) => {
    if (SEM) { const mine = focus && (g.s === focus || g.t === focus); return mine ? 1.8 : focus ? 0.04 : (visible(g.s) && visible(g.t) ? 0.11 : 0.02); }
    return visible(g.s) ? (S.sel === g.s || S.hover === g.s ? 1.6 : S.hotTopic ? 0.6 : 0.22) : 0.03;
  });
  fill(ties, tieSegs, (g) => colour[KI[g.a.k]], (g) => S.hotTopic && S.hotTopic !== g.a.k ? 0.15 : 0.7);
  ["aCol", "aAlpha", "aSize"].forEach((k) => { beads.geometry.attributes[k].needsUpdate = true; lights.geometry.attributes[k].needsUpdate = true; });
}

// ---------- view: free rotation, zoom, fly-to ----------
const BASE = 0.0000667;   // radians per millisecond at rest: the Oracle family's pace (one turn in about 94 seconds)
let liftY = 0, HOME = 4.7, dist = 4.7, distTo = 4.7, W = 1, H = 1, idleAt = 0, fly = null, drag = null, vel = { x: 0, y: 0 };
world.quaternion.setFromEuler(new THREE.Euler(0.28, -0.6, 0));
function size() {
  const r = cv.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
  renderer.setSize(W, H, false); cam.aspect = W / H; if (liftY) cam.setViewOffset(W, H, 0, H * liftY, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  const fit = (cam.aspect < 1 ? 4.7 / Math.max(0.5, cam.aspect) * 0.8 : 4.7) * (parseFloat(getComputedStyle(stage).getPropertyValue("--o3-fit")) || 1);   // a page can bring the globe closer if (Math.abs(distTo - HOME) < 1e-3) { distTo = dist = fit; } HOME = fit;
  const s = H / (2 * Math.tan(cam.fov * Math.PI / 360)) * renderer.getPixelRatio();
  beads.material.uniforms.uScale.value = s; lights.material.uniforms.uScale.value = s;
}
new ResizeObserver(size).observe(cv);
const turn = (ax, ay) => { const q = new THREE.Quaternion(); q.setFromAxisAngle(V(0, 1, 0), ax); world.quaternion.premultiply(q); q.setFromAxisAngle(V(1, 0, 0), ay); world.quaternion.premultiply(q); };
function flyTo(dirLocal, zoom) {
  const now = world.quaternion.clone(), d = dirLocal.clone().normalize().applyQuaternion(now);
  const delta = new THREE.Quaternion().setFromUnitVectors(d, V(0, 0, 1));
  fly = { a: now, b: delta.multiply(now), t0: performance.now(), dur: still ? 1 : 1100 };
  if (zoom) distTo = zoom;
  idleAt = performance.now() + 6000;
}
const api = {
  ev, studies, people, REG, KEYS, TOPICS, span: [Y0, Y1],
  colour: (k) => "#" + colour[KI[k]].getHexString(),
  select(s, fly = true) { S.sel = s; paint(); if (s && fly) flyTo(s.dir, Math.min(distTo, HOME * 0.62)); ev.dispatchEvent(new CustomEvent("select", { detail: s })); },
  topic(k, fly = true) { S.hotTopic = S.hotTopic === k ? null : k; paint(); if (S.hotTopic && fly) flyTo(REG[KI[k]].c, HOME * 0.72); ev.dispatchEvent(new CustomEvent("topic", { detail: S.hotTopic })); },
  years(a, b) { S.yr = [a, b]; paint(); },
  search(q) { S.q = q.trim(); paint(); return studies.filter(visible); },
  lift(f) { liftY = f; size(); },
  zoom(f) { distTo = clamp(distTo * f, 1.55, 7.5); idleAt = performance.now() + 6000; },
  reset() { S.sel = null; S.hotTopic = null; S.q = ""; S.yr = [Y0, Y1]; distTo = HOME; paint(); ev.dispatchEvent(new CustomEvent("select", { detail: null })); ev.dispatchEvent(new CustomEvent("topic", { detail: null })); },
  step(n) { const list = studies.filter(visible); if (!list.length) return; const i = S.sel ? list.indexOf(S.sel) : -1; api.select(list[(i + n + list.length) % list.length]); },
  get state() { return S; },
  semantic: SEM, layout: LAY || null,
  isOn: (s) => visible(s),
  // screen positions for the HUD
  screen(v) { const p = v.clone().applyQuaternion(world.quaternion); const facing = p.clone().normalize().dot(V(0, 0, 1).sub(V(0, 0, 0))) ; p.project(cam); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, facing: v.clone().normalize().applyQuaternion(world.quaternion).z }; },
  globe() { const ang = Math.asin(1 / dist), r = Math.tan(ang) / Math.tan(cam.fov * Math.PI / 360) * H / 2; return { x: W / 2, y: H / 2 - H * liftY, r, dist }; },
  heading() { const f = V(0, 0, 1).applyQuaternion(world.quaternion.clone().invert()); return { lat: Math.asin(clamp(f.y, -1, 1)) * 180 / Math.PI, lon: Math.atan2(f.x, f.z) * 180 / Math.PI }; },
};
window.GRP_ORACLE3D = api;

// pointer: drag turns the globe on any axis, wheel or pinch zooms, click picks the nearest bead
const pts = new Map();
function nearest(x, y) {
  let best = null, bd = 18 * 18;
  studies.forEach((s) => { if (!visible(s)) return; const p = api.screen(s.pos); if (p.facing < 0.05) return; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = s; } });
  return best;
}
cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; fly = null; vel = { x: 0, y: 0 }; });
cv.addEventListener("pointermove", (e) => {
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (pts.has(e.pointerId)) {
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()], pa = [...pts.keys()].map((k) => k === e.pointerId ? prev : pts.get(k)); const d0 = Math.hypot(pa[0].x - pa[1].x, pa[0].y - pa[1].y), d1 = Math.hypot(a.x - b.x, a.y - b.y); if (d0 > 0) distTo = clamp(distTo * d0 / d1, 1.55, 7.5); return; }
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y, k = 0.0055 * dist / 4.7;
    turn(dx * k, dy * k); vel = { x: dx * k, y: dy * k }; drag.moved += Math.abs(dx) + Math.abs(dy); idleAt = performance.now() + 6000; return;
  }
  const h = nearest(x, y); if (h !== S.hover) { S.hover = h; paint(); cv.style.cursor = h ? "pointer" : "grab"; ev.dispatchEvent(new CustomEvent("hover", { detail: h })); }
});
const up = (e) => {
  pts.delete(e.pointerId);
  if (drag && drag.moved < 6) { const r = cv.getBoundingClientRect(); const h = nearest(e.clientX - r.left, e.clientY - r.top); api.select(h, !!h); }
  if (!pts.size) drag = null;
};
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
cv.addEventListener("pointerleave", () => { if (S.hover) { S.hover = null; paint(); ev.dispatchEvent(new CustomEvent("hover", { detail: null })); } });
// On a scrolling page (the Oracles page) the wheel only zooms once the globe is in hand (clicked or dragged), or with Ctrl/Cmd held,
// so scrolling past the globe still scrolls the page. On the full-screen preview it always zooms.
const paged = document.documentElement.scrollHeight > innerHeight + 4 || !!stage.closest(".o3m");
let held = false;
cv.addEventListener("pointerdown", () => { held = true; });
stage.addEventListener("pointerleave", () => { held = false; });
cv.addEventListener("wheel", (e) => { if (paged && !held && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); api.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
addEventListener("keydown", (e) => {
  if (e.target.closest && e.target.closest("input,textarea,select")) return;
  if (stage.closest(".o3m") && !stage.matches(":hover") && !stage.contains(document.activeElement)) return;   // on the Oracles page, keys only steer the globe while you're on it
  const k = e.key, step = 0.12;
  if (k === "ArrowLeft") turn(-step, 0); else if (k === "ArrowRight") turn(step, 0); else if (k === "ArrowUp") turn(0, -step); else if (k === "ArrowDown") turn(0, step);
  else if (k === "+" || k === "=") api.zoom(0.85); else if (k === "-" || k === "_") api.zoom(1.18);
  else if (/^[1-9]$/.test(k)) api.topic(KEYS[+k - 1]);
  else if (k === "n" || k === "]") api.step(1); else if (k === "p" || k === "[") api.step(-1);
  else if (k === "Escape" || k === "0") api.reset(); else return;
  idleAt = performance.now() + 6000; e.preventDefault();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint);
new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

// ---------- loop ----------
let last = performance.now(), born = performance.now(), on = true;
new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) { last = performance.now(); requestAnimationFrame(frame); } }).observe(stage);
function frame(t) {
  if (!on) return;
  const dt = Math.min(50, t - last); last = t;
  if (fly) { const u = ease((t - fly.t0) / fly.dur); world.quaternion.slerpQuaternions(fly.a, fly.b, u); if (u >= 1) fly = null; }
  else if (!drag) {
    if (Math.abs(vel.x) + Math.abs(vel.y) > 1e-5) { turn(vel.x, vel.y); vel.x *= 0.92; vel.y *= 0.92; }
    else if (!still && t > idleAt) turn(BASE * dt, 0);
  }
  const intro = still ? 1 : ease((t - born) / 1600);
  dist += (distTo - dist) * Math.min(1, dt * 0.008);
  cam.position.set(0, 0, dist + (1 - intro) * 3); cam.lookAt(0, 0, 0);
  world.scale.setScalar(0.6 + 0.4 * intro);
  renderer.render(scene, cam);
  ev.dispatchEvent(new CustomEvent("frame"));
  if (!still || fly || drag || Math.abs(dist - distTo) > 1e-3 || t - born < 1700) requestAnimationFrame(frame);
  else setTimeout(() => requestAnimationFrame(frame), 120);
}
size(); paint(); requestAnimationFrame(frame);
