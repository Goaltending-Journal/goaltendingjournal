/* 3D view of the Scoring Heat Map on goalies.html, drawn with three.js (loaded from jsDelivr when the 3D view is shown).
   Same data and filters as the flat map: its contour steps and lines (Goldy's pick, 2026-12-22, in place of hexagon columns) are
   draped over the ice, which rises where more goals (or shots) come from, and each goal is a thin pin standing on the surface
   where it was shot from, in its Broadcast Steel shot-type colour
   (Goldy 2026-12-16: sharper than the old glowing orbs). One free view: drag to orbit, scroll or pinch to zoom. Click a pin
   to lock on: a reticle marks it and a broadcast lower third names the shooter, like the Master Oracle's HUD; a score bug
   shows the goalie and situation.
   Units are feet, in the flat map's coordinates: x across the ice (0-85), y down from the end boards,
   goal line at y=11, blue line at y=75. In 3D, X = x - 42.5, Z = y - 40, Y is up. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const CX = 42.5, CZ = 40;                       // map point that sits at the scene origin
const P = (x, y, h = 0) => new THREE.Vector3(x - CX, h, y - CZ);
const NET = P(42.5, 10);                        // centre of the goal mouth
const MAX_H = 3.5;                               // highest point of the surface, in feet
const PIN_H = 1.8, PIN_R = 0.045, HEAD_R = 0.2;   // each goal is a pin: a needle with a small round head
export const VIEWS = [
  ["point", "From the point", P(42.5, 92, 26), P(42.5, 34, 0)],
  ["over", "Overhead", P(42.5, 38.5, 112), P(42.5, 38, 0)],
  ["goalie", "Goalie's eye", P(42.5, 1, 22), P(42.5, 46, 0)],
];

// Rink outline, same path as the flat map: straight sides, 28 ft corners, open at the blue line.
function rinkShape() {
  const s = new THREE.Shape();
  s.moveTo(0 - CX, 75 - CZ); s.lineTo(0 - CX, 28 - CZ);
  s.absarc(28 - CX, 28 - CZ, 28, Math.PI, 1.5 * Math.PI, false);
  s.lineTo(57 - CX, 0 - CZ);
  s.absarc(57 - CX, 28 - CZ, 28, 1.5 * Math.PI, 2 * Math.PI, false);
  s.lineTo(85 - CX, 75 - CZ); s.lineTo(0 - CX, 75 - CZ);
  return s;
}
const flatLine = (pts, mat, h = 0.03) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => P(x, y, h))), mat);
const arc = (cx, cy, r, a0, a1, n = 48) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

export function create(host, api) {
  const cs = () => getComputedStyle(host); // host inherits the page tokens plus the heat map's --gs-* palette
  const tok = (n) => cs().getPropertyValue(n).trim();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  host.appendChild(renderer.domElement);
  renderer.domElement.className = "gm3d-canvas";
  renderer.domElement.setAttribute("role", "img");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.minDistance = 6; controls.maxDistance = 170;
  controls.maxPolarAngle = Math.PI * 0.49;     // stay above the ice
  controls.screenSpacePanning = false;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.1);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-30, 70, 40);
  scene.add(hemi, sun);

  // Static rink: ice, boards, lines, crease and net. Rebuilt only when the theme changes.
  const rink = new THREE.Group(); scene.add(rink); let lit = "";
  function buildRink() {
    rink.clear(); lit = tok("--ice");
    const ice = tok("--ice"), line = tok("--line"), chalk = tok("--chalk"), crease = tok("--crease"), bad = tok("--bad");
    scene.background = new THREE.Color(tok("--boards"));
    // shapes are drawn in x/y; rotating +90° about X lays them flat with shape y -> scene +z
    const iceMesh = new THREE.Mesh(new THREE.ShapeGeometry(rinkShape(), 48), new THREE.MeshStandardMaterial({ color: ice, roughness: 0.35, metalness: 0, side: THREE.DoubleSide }));
    iceMesh.rotation.x = Math.PI / 2; rink.add(iceMesh);
    const boards = new THREE.Mesh(new THREE.ExtrudeGeometry(rinkShape(), { depth: 3.5, bevelEnabled: false, curveSegments: 48 }),
      new THREE.MeshStandardMaterial({ color: line, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    boards.rotation.x = Math.PI / 2; boards.position.y = 3.5; rink.add(boards);
    const mk = new THREE.LineBasicMaterial({ color: chalk, transparent: true, opacity: 0.28 });
    const outline = rinkShape().getPoints(64).map((v) => [v.x + CX, v.y + CZ]);
    rink.add(flatLine(outline, mk, 3.5));
    rink.add(flatLine([[0, 11], [85, 11]], new THREE.LineBasicMaterial({ color: bad, transparent: true, opacity: 0.6 })));
    rink.add(flatLine([[0, 75], [85, 75]], new THREE.LineBasicMaterial({ color: crease })));
    rink.add(flatLine(arc(20.5, 31, 15, 0, 2 * Math.PI), mk), flatLine(arc(64.5, 31, 15, 0, 2 * Math.PI), mk));
    const creaseFill = new THREE.Mesh(new THREE.CircleGeometry(6, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: crease, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    creaseFill.rotation.x = Math.PI / 2; creaseFill.position.copy(P(42.5, 11, 0.02)); rink.add(creaseFill);
    // Net: posts and crossbar in red, mesh as faint lines. Mouth 6 ft wide, 4 ft high, 3.3 ft deep.
    const post = new THREE.MeshStandardMaterial({ color: bad, roughness: 0.4 });
    const tube = (a, b) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, d.length(), 10), post); m.position.copy(a).add(d.multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m; };
    const L0 = P(39.5, 11, 0), R0 = P(45.5, 11, 0), L1 = P(39.5, 11, 4), R1 = P(45.5, 11, 4);
    rink.add(tube(L0, L1), tube(R0, R1), tube(L1, R1));
    const back = new THREE.LineBasicMaterial({ color: chalk, transparent: true, opacity: 0.35 });
    const b = [P(39.5, 7.7, 0), P(45.5, 7.7, 0), P(39.5, 7.7, 2.2), P(45.5, 7.7, 2.2)];
    const seg = (pts) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), back);
    rink.add(seg([L1, b[2], R1, b[3], b[2], b[3], b[2], b[0], b[3], b[1], b[0], b[1], L0, b[0], R0, b[1]]));
  }

  // Data layers: the contour surface, and one InstancedMesh each for the pin heads and needles.
  let surf = null, cur = null, pucks = null, halos = null, goals = [], pinAt = [], locked = -1;
  const tmp = new THREE.Object3D(), col = new THREE.Color();
  function update(c, opts) {
    if (surf) { scene.remove(surf); surf.geometry.dispose(); surf.material.map.dispose(); surf.material.dispose(); surf = null; }
    if (pucks) { scene.remove(pucks); pucks.geometry.dispose(); pucks.material.dispose(); pucks = null; }
    if (halos) { scene.remove(halos); halos.geometry.dispose(); halos.material.dispose(); halos = null; }
    cur = c; if (tok("--ice") !== lit) buildRink();   // light or dark mode changed
    const heat = api.heat(c).h, [per, w, d] = api.grid, rise = (x, y) => MAX_H * api.at(heat, x, y);
    const pos = new Float32Array(w * d * 3), uv = new Float32Array(w * d * 2), idx = new Uint32Array((w - 1) * (d - 1) * 6);
    for (let j = 0, k = 0, q = 0; j < d; j++) for (let i = 0; i < w; i++, k++) {
      pos.set([i / per - CX, 0.04 + MAX_H * heat[k], j / per - CZ], k * 3); uv.set([i / (w - 1), 1 - j / (d - 1)], k * 2);
      if (i < w - 1 && j < d - 1) { idx.set([k, k + w, k + 1, k + 1, k + w, k + w + 1], q); q += 6; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
    const map = new THREE.CanvasTexture(api.skin(c, tok("--ice"), tok("--chalk"), tok("--bad")));
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    surf = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.45, alphaTest: 0.5, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));   // clear outside the boards
    scene.add(surf);
    goals = opts.dots ? c.shots.filter((s) => s[3] && s[1] >= 25) : []; pinAt = [];
    if (goals.length) {
      const sg = new THREE.CylinderGeometry(PIN_R, PIN_R, PIN_H, 6); sg.translate(0, PIN_H / 2, 0);
      const hg = new THREE.SphereGeometry(HEAD_R, 14, 10); hg.translate(0, PIN_H, 0);
      pucks = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 }), goals.length);
      halos = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ roughness: 0.5 }), goals.length);   // the needles
      const oc = new THREE.Color(), cache = new Map();
      const colourOf = (s) => { const k = api.goalTok ? api.goalTok(s) : "--chalk"; if (!cache.has(k)) cache.set(k, new THREE.Color(tok(k) || tok("--chalk"))); return cache.get(k); };
      pinAt = [];
      goals.forEach((s, i) => {
        // NHL locations are whole feet: spread each pin a little so goals from one spot stand side by side
        const j1 = ((i * 9301 + 49297) % 233280) / 233280 - 0.5, j2 = ((i * 4096 + 150889) % 714025) / 714025 - 0.5;
        const x = api.mapX(s) + j1 * 0.9, y = api.mapY(s) + j2 * 0.9, h = rise(x, y) + 0.04;
        tmp.position.copy(P(x, y, h)); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
        pucks.setMatrixAt(i, tmp.matrix); halos.setMatrixAt(i, tmp.matrix); pinAt.push(P(x, y, h + PIN_H));
        oc.copy(colourOf(s)); pucks.setColorAt(i, oc); halos.setColorAt(i, oc);
      });
      pucks.instanceMatrix.needsUpdate = true; halos.instanceMatrix.needsUpdate = true;
      pucks.instanceColor.needsUpdate = true; halos.instanceColor.needsUpdate = true;
      scene.add(pucks); scene.add(halos);
    }
    lock(null); bugEl.innerHTML = api.bug ? `<span>GRP</span>${api.bug().map((t) => `<span>${esc(t)}</span>`).join("")}<span>${goals.length} goals</span>` : "";
    renderer.domElement.setAttribute("aria-label", `3D ${opts.view === "goals" ? "goals" : opts.view === "shots" ? "shots" : "save %"} map: ${goals.length} goals shown as pins. Drag to turn, scroll to zoom, click a pin for who scored.`);
    dirty = true;
  }

  // Broadcast HUD over the canvas: score bug, lock-on reticle and lower third (same look as the Goalie Oracle and Master Oracle)
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  host.classList.add("gm3d-host");
  const bugEl = document.createElement("div"), retEl = document.createElement("div"), ltEl = document.createElement("div");
  bugEl.className = "gm3d-bug"; retEl.className = "gm3d-ret"; ltEl.className = "gm3d-lt"; ltEl.setAttribute("aria-live", "polite");
  host.append(bugEl, retEl, ltEl);
  function lock(i) {
    locked = i == null ? -1 : i; dirty = true;
    if (locked < 0) { ltEl.classList.remove("on"); retEl.classList.remove("on"); return; }
    const s = goals[locked], g = api.goalInfo(s), c = tok(api.goalTok(s)) || tok("--chalk");
    ltEl.style.setProperty("--c", c);
    ltEl.innerHTML = `<div><span class="ty">${esc(g.type)}</span><span class="nm"><b>${esc(g.who)}</b><span>${esc(g.line)}</span></span></div>`;
    ltEl.classList.add("on"); retEl.classList.remove("on"); void retEl.offsetWidth; retEl.classList.add("on");
  }
  const pv = new THREE.Vector3();
  function placeRet() {
    if (locked < 0 || !pinAt[locked]) return;
    pv.copy(pinAt[locked]).project(camera);
    retEl.style.left = ((pv.x + 1) / 2 * renderer.domElement.clientWidth) + "px"; retEl.style.top = ((1 - pv.y) / 2 * renderer.domElement.clientHeight) + "px";
  }
  let down = null;
  renderer.domElement.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) { down = null; return; } down = null;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    const hit = [pucks, halos].filter(Boolean).flatMap((m) => ray.intersectObject(m)).sort((a, b) => a.distance - b.distance)[0];
    lock(hit ? hit.instanceId : null);
  });

  // Hover: pins first (who scored), then the surface (goals on shots around that spot).
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.buttons) { api.hideTip(); return; }
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hp = [pucks, halos].filter(Boolean).flatMap((m) => ray.intersectObject(m)).sort((a, b) => a.distance - b.distance)[0];
    if (hp) return api.puckTip(e, goals[hp.instanceId]);
    const hc = surf && ray.intersectObject(surf)[0];
    if (hc) return api.spotTip(e, cur, hc.point.x + CX, hc.point.z + CZ);
    api.hideTip();
  });
  renderer.domElement.addEventListener("pointerleave", () => api.hideTip());

  // Camera presets ease between views; reduced motion jumps.
  let fly = null;
  function view(k, instant) {
    const v = VIEWS.find((x) => x[0] === k) || VIEWS[0];
    const still = instant || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) { camera.position.copy(v[2]); controls.target.copy(v[3]); controls.update(); dirty = true; return; }
    fly = { t0: performance.now(), p0: camera.position.clone(), t0v: controls.target.clone(), p1: v[2], t1: v[3] };
  }

  let dirty = true, raf = 0, visible = true;
  controls.addEventListener("change", () => (dirty = true));
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!visible) return;
    if (fly) {
      const u = Math.min(1, (now - fly.t0) / 900), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0v, fly.t1, e);
      if (u >= 1) fly = null;
      dirty = true;
    }
    controls.update();
    if (dirty) { renderer.render(scene, camera); placeRet(); dirty = false; }
  }
  function size() {
    const w = Math.max(240, host.clientWidth), h = Math.round(Math.min(w * 0.82, innerHeight * 0.72));
    renderer.setSize(w, h, false); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px";
    camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true;
  }
  const ro = new ResizeObserver(size); ro.observe(host);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) dirty = true; }); io.observe(renderer.domElement);
  buildRink(); size(); view("point", true); raf = requestAnimationFrame(tick);

  return {
    update, view,
    theme() { buildRink(); dirty = true; },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); bugEl.remove(); retEl.remove(); ltEl.remove(); host.classList.remove("gm3d-host"); },
  };
}
