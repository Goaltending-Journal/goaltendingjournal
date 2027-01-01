/* Scoring Maps inside GoalieZone (Goldy, 2026-12-31: "let's have fun and redesign this to meet the current standards of GoalieZone"; "why not both?" on the two cameras).
   Only the goals, one layer: each is a streak of light from where the shot was taken into the net, in its shot type's color. No heat and no danger zones here,
   since Depth Charts has each club's heat map. Two cameras, Behind the Net and Blue Line; drag to look around, pick a goal for who scored.
   The ice is the Overhead render itself (zone-rink.js dresses it in the picked goalie's club colors), laid flat on a live 3D rink, so it can turn.
   goalies-advanced.js loads this file the first time the section opens. Data: goal-map-data.js (NHL play-by-play). The NHL gives where a shot was taken, not its
   flight, so the curve is drawing, not data. Uses the page's $, esc, store, TEAMS, fmtSv, openGoalie and goalies-advanced.js's GM, SHOT_TOK. */
import * as T from "./vendor/three/three.module.min.js";

const sec = $("#gmSec"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, PI = Math.PI;
const TYPES = [["--gs-wrist", "Wrist"], ["--gs-snap", "Snap"], ["--gs-tip", "Tip-In"], ["--gs-back", "Backhand"], ["--gs-slap", "Slap"], ["--gs-wrap", "Wraparound"], ["--gs-other", "Other"]];
const typeOf = (s) => { const k = SHOT_TOK[GM.shotTypes[s[5]]]; return TYPES.some((t) => t[0] === k) ? k : "--gs-other"; };
const STR = [["all", "All"], ["0", "5v5"], ["1", "Power Play"], ["2", "Short-Handed"]], CAMS = [["net", "Behind the Net"], ["point", "Blue Line"]];
const at = { id: store.get("gm:goalie", ""), str: store.get("gm:str", "all"), cam: store.get("gm:cam", "net"), type: "" };
if (!STR.some((s) => s[0] === at.str)) at.str = "all"; if (!CAMS.some((c) => c[0] === at.cam)) at.cam = "net";
const feet = (s) => Math.hypot(89 - s[1], s[2]), lastName = GRP_JERSEY.last, who = (g) => GRP_JERSEY.short(g[1], GM.goalies.map((x) => x[1]));
const goalie = () => GM.goalies.findIndex((g) => String(g[0]) === at.id);

/* ---- words around the rink ---- */
const faced = new Set(GM.shots.map((s) => s[0])), list = GM.goalies.map((g, i) => [i, g]).filter(([i]) => faced.has(i)).sort((a, b) => lastName(a[1][1]).localeCompare(lastName(b[1][1])));
if (!list.some(([, g]) => String(g[0]) === at.id)) at.id = "";
sec.innerHTML = `<h2>Scoring Maps</h2><canvas id="smIce" role="img"></canvas><i class="sm-v"></i>
  <div id="smWho"><img alt="" referrerpolicy="no-referrer" hidden><label><b></b><svg viewBox="0 0 20 12" aria-hidden="true"><path d="M2 2l8 8 8-8"/></svg><select id="gmGoalie" aria-label="Goalie"><option value="">All Goalies</option>${list.map(([, g]) => `<option value="${g[0]}">${esc(who(g))} · ${esc(g[2])}</option>`).join("")}</select></label><button type="button" id="smPro" hidden>Profile</button></div>
  <div id="smSet"><div role="group" aria-label="Camera" data-k="cam">${CAMS.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join("")}</div><div role="group" aria-label="Situation" data-k="str">${STR.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join("")}</div></div>
  <div id="smTypes" role="group" aria-label="Show one shot type"></div><dl id="smNums"></dl><div id="smPop" role="status" hidden></div>`;
const cv = $("#smIce"), pop = $("#smPop");

let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { cv.insertAdjacentHTML("afterend", `<p class="sm-no">The 3D rink needs WebGL, which this browser has turned off.</p>`); }
const tint = Object.fromEntries(TYPES.map(([k]) => [k, new T.Color(getComputedStyle(sec).getPropertyValue(k).trim() || "#fff").convertLinearToSRGB()]));

/* ---- the rink, in feet: x across, y up, z from the goal line out to the blue line (64) and center ice (89) ---- */
const sc = new T.Scene(), eye = new T.PerspectiveCamera(40, 1, .5, 400); sc.background = new T.Color("#03070a"); sc.fog = new T.Fog("#03070a", 62, 150);
const arc = (x, z, r, a, b, n = 64) => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(a + (b - a) * i / n), z + r * Math.sin(a + (b - a) * i / n)]);
const wall = [[-42.5, 88], [-42.5, 17], ...arc(-14.5, 17, 28, PI, 1.5 * PI, 40), ...arc(14.5, 17, 28, 1.5 * PI, 2 * PI, 40), [42.5, 17], [42.5, 88]];
const add = (g, m, y = 0) => { const o = new T.Mesh(g, m); o.position.y = y; sc.add(o); return o; };
const strip = (pts, y0, y1, color, opacity) => { const v = []; pts.slice(1).forEach((b, i) => { const a = pts[i]; for (const [q, y] of [[a, y0], [b, y0], [a, y1], [a, y1], [b, y0], [b, y1]]) v.push(q[0], y, q[1]); }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); return add(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })); };
const sheet = new T.Shape(wall.map(([x, z]) => new T.Vector2(x, -z))), floor = new T.ShapeGeometry(sheet); floor.rotateX(-PI / 2);
{ // where each spot of ice sits in the Overhead picture: that camera looks straight down from 92 ft (CAM.over in zone-rink.js)
  const p = floor.attributes.position, uv = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv.push((1 - 2.01754379 * x / 92) / 2, (1 + (93.61403656 - 1.61403513 * (89 - z)) / 92) / 2); } floor.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); }
const paint = document.createElement("canvas"), skin = new T.CanvasTexture(paint); skin.colorSpace = T.SRGBColorSpace; skin.anisotropy = R ? R.capabilities.getMaxAnisotropy() : 1;
const ice = add(floor, new T.MeshBasicMaterial({ color: "#0d1a21" }));
strip(wall, 0, .8, "#5b6a70", 1); strip(wall, .8, 3.5, "#39464c", 1); strip(wall, 3.5, 3.75, "#9fb4bb", 1); strip(wall, 3.75, 8, "#9fd8e2", .035);
{ // the net: 6 ft by 4 ft, square where the posts meet the crossbar
  const tube = (pts, r, color) => pts.slice(1).forEach((q, i) => { const a = new T.Vector3(...pts[i]), b = new T.Vector3(...q), m = add(new T.CylinderGeometry(r, r, a.distanceTo(b) + r * 1.6, 10), new T.MeshBasicMaterial({ color })); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); });
  tube([[-3, 0, 0], [-3, 4, 0], [3, 4, 0], [3, 0, 0]], .1, "#ff3b34"); const back = [[-3, 0], [-3.6, -1.5], [-2.6, -3.2], [0, -3.4], [2.6, -3.2], [3.6, -1.5], [3, 0]]; tube(back.map(([x, z]) => [x, .06, z]), .06, "#dfe9ea");
  const v = [], seg = (a, b) => v.push(...a, ...b); for (let i = -6; i <= 6; i++) { seg([i / 2, 4, 0], [i / 2 * .97, 3.9, -1.6]); seg([i / 2 * .97, 3.9, -1.6], [i / 2 * .87, .05, -3.3]); }
  for (let k = 0; k < 7; k++) back.slice(1).forEach((b, i) => seg([back[i][0], k * .58, back[i][1] * (1 - k * .08)], [b[0], k * .58, b[1] * (1 - k * .08)]));
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); sc.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: "#dfe9ea", transparent: true, opacity: .3 }))); }
{ // the crowd, rows of quiet seats as in the Scout view
  const v = []; for (let r = 0; r < 20; r++) { const o = 7 + r * 2.6, path = [[-42.5 - o, 84], [-42.5 - o, 17], ...arc(-14.5, 17, 28 + o, PI, 1.5 * PI, 24), ...arc(14.5, 17, 28 + o, 1.5 * PI, 2 * PI, 24), [42.5 + o, 84]]; path.slice(1).forEach((b, i) => { const a = path[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 0; k < n; k++) if (Math.random() < .8) v.push(a[0] + (b[0] - a[0]) * k / n, 5 + r * 1.7, a[1] + (b[1] - a[1]) * k / n); }); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); const m = new T.PointsMaterial({ color: "#2b373d", size: .9 });
  m.onBeforeCompile = (o) => { o.vertexShader = o.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\nif(-mvPosition.z<48.)gl_Position=vec4(2.,2.,2.,1.);"); }; sc.add(new T.Points(g, m)); }   // none right in front of the camera
// the render, dressed in the goalie's club colors. Its own net is painted out, since a 3D one stands there
const arena = window.ZONE_ARENA ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "zone-rink.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
let wore;
async function dress(club) {
  if (wore === club) return; wore = club; const k = TEAMS[club] || {}, cols = club ? [k.primary || "#8ea0a6", k.secondary || "#8ea0a6"] : ["#8ea0a6", "#5ff0c8"];
  try { await arena; const c = document.createElement("canvas"); await ZONE_ARENA.dress(c, "over", { a: "", b: club ? cols[0] : "#9fd8e2", home: cols }); if (wore !== club || !c.width) return;
    const w = paint.width = c.width, h = paint.height = c.height, x = paint.getContext("2d"), U = (v) => (1 + 2.01754379 * v / 92) / 2 * w, V = (d) => (1 - (93.61403656 - 1.61403513 * d) / 92) / 2 * h; x.drawImage(c, 0, 0);
    const [l, r, t, b] = [U(-4.6), U(4.6), V(89.15), V(95)], n = b - t; x.drawImage(c, U(-9.6), t, U(-5) - U(-9.6), n, l, t, (r - l) / 2 + 1, n); x.drawImage(c, U(5), t, U(9.6) - U(5), n, (l + r) / 2, t, (r - l) / 2, n);
    skin.dispose(); ice.material.map = skin; ice.material.color.set("#8f9a9e"); ice.material.needsUpdate = skin.needsUpdate = true; } catch (e) { /* plain dark ice stays */ }
}

/* ---- the streaks: one ribbon, drawn once for each goal ---- */
const N = 30, rib = (() => { const p = [], ix = []; for (let i = 0; i <= N; i++) { p.push(i / N, -1, 0, i / N, 1, 0); if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } return [new T.Float32BufferAttribute(p, 3), ix]; })();
// the feed rounds to the foot, so goals from one spot are spread within that foot
const part = (n) => (n - Math.floor(n) - .5) * .9, ends = (s) => [-s[2] + part(s.i * .754878), 89 - s[1] + part(s.i * .569840)], ctrl = (x, z) => (z < .6 ? [(x < 0 ? -1 : 1) * Math.max(4.5, Math.abs(x)), 2, 4.5] : [x / 2, 1.6 + .17 * Math.hypot(x, z), z / 2]), GOAL = [0, 1.9, -.2];
const along = (s, t) => { const [x, z] = ends(s), a = [x, .25, z], c = ctrl(x, z), u = 1 - t; return new T.Vector3(...a.map((v, i) => u * u * v + 2 * u * t * c[i] + t * t * GOAL[i])); };
const light = (o) => new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { res: { value: new T.Vector2(1, 1) }, W: { value: 2 }, grow: { value: 1 }, time: { value: 0 }, lo: { value: .2 }, hi: { value: .6 }, puck: { value: calm ? 0 : 1 }, ...o },
  vertexShader: `attribute vec3 a,c,col;attribute float seed;uniform vec2 res;uniform float W,grow,time,puck;varying vec3 K;varying float vt,vs,vp,vg;
    vec3 at(float t){float u=1.-t;return u*u*a+2.*u*t*c+t*t*vec3(0.,1.9,-.2);}
    void main(){float t=position.x;vec4 P=projectionMatrix*viewMatrix*vec4(at(t),1.),Q=projectionMatrix*viewMatrix*vec4(at(t+.012),1.);
    vec2 d=(Q.xy/Q.w-P.xy/P.w)*res;d=length(d)>1e-4?normalize(d):vec2(1.,0.);P.xy+=vec2(-d.y,d.x)*position.y*W/res*P.w;if(P.w<.6||Q.w<.6)P=vec4(2.,2.,2.,1.);
    gl_Position=P;K=col;vt=t;vs=position.y;vg=clamp(grow*1.7-seed*.7,0.,1.);vp=puck*(fract(time*.16+seed*7.3)*3.-.4);}`,
  fragmentShader: `uniform float lo,hi;varying vec3 K;varying float vt,vs,vp,vg;void main(){if(vt>vg)discard;float m=sin(3.1416*min(1.,vt*1.01)),p=exp(-pow((vt-vp)*16.,2.))*step(.01,vp),e=1.-vs*vs;
    gl_FragColor=vec4(mix(K,vec3(1.),p*.5)*(lo+hi*m*m+p*(.35+hi))*e,1.);}` });
const shape = (goals) => { const g = new T.InstancedBufferGeometry(), a = [], c = [], col = [], seed = []; g.setAttribute("position", rib[0]); g.setIndex(rib[1]); g.instanceCount = goals.length;
  goals.forEach((s) => { const [x, z] = ends(s), k = tint[typeOf(s)]; a.push(x, .25, z); c.push(...ctrl(x, z)); col.push(k.r, k.g, k.b); seed.push((s.i * .61803) % 1); });
  [["a", a, 3], ["c", c, 3], ["col", col, 3], ["seed", seed, 1]].forEach(([n, v, d]) => g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(v), d))); return g; };
const disc = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, "#fff"], [.24, "#ffffffd8"], [.46, "#ffffff30"], [1, "#fff0"]].forEach((s) => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const rays = new T.Mesh(shape([]), light()), hot = new T.Mesh(shape([]), light({ puck: { value: 0 } })), glow = new T.Mesh(hot.geometry, light({ puck: { value: 0 } })), dots = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: disc, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
const ring = new T.Mesh(new T.RingGeometry(1.35, 1.55, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: "#fff", fog: false })); [rays, glow, hot, dots, ring].forEach((o) => { o.frustumCulled = false; sc.add(o); }); [glow, hot, ring].forEach((o) => { o.visible = false; });
glow.material.uniforms.lo.value = .18; glow.material.uniforms.hi.value = .14; hot.material.uniforms.lo.value = 1; hot.material.uniforms.hi.value = .3;

/* ---- cameras ---- */
const SPOT = { net: [PI, 1.245, 45, 16, 1.5], point: [0, 1.046, 74, 18, -3] }, cam = [...SPOT[at.cam]]; let swing = null, zoom = 1, wide = true, W = 0, H = 0, born = 0, still = true;
function go(k) { const from = [...cam], to = [...SPOT[k]]; to[0] += 2 * PI * Math.round((from[0] - to[0]) / (2 * PI) - (k === "net" ? .01 : -.01)); still = true; zoom = 1; swing = calm ? null : { from, to, t0: performance.now() }; if (calm) cam.splice(0, 5, ...to); }
function aim(now) {
  if (swing) { const t = Math.min(1, (now - swing.t0) / 1500), e = t * t * (3 - 2 * t); swing.to.forEach((v, i) => { cam[i] = swing.from[i] + (v - swing.from[i]) * e; }); cam[1] -= .28 * Math.sin(PI * t); if (t === 1) swing = null; }
  const [th, ph, r0, z, y] = cam, r = r0 * zoom * (wide ? 1 : at.cam === "net" ? 1.1 : 1.16), a = th + (still && !calm && !swing ? .05 * Math.sin(now / 5200) : 0);
  sc.fog.near = r + 20; sc.fog.far = r + 108; eye.position.set(r * Math.sin(ph) * Math.sin(a), Math.max(2, y + r * Math.cos(ph)), z + r * Math.sin(ph) * Math.cos(a)); eye.lookAt(0, y, z); eye.updateMatrixWorld();
}
function size() {
  W = Math.min(cv.clientWidth, innerWidth); H = Math.min(cv.clientHeight, innerHeight); if (!W || !R) return; wide = W > 760; R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(W, H, false); eye.fov = Math.max(40, Math.min(66, 2 * 180 / PI * Math.atan(.5 * H / W))); eye.aspect = W / H; eye.setViewOffset(W, H, wide ? 84 : 0, wide ? H * .03 : H * .02, W, H); eye.updateProjectionMatrix();
  [rays, hot, glow].forEach((m) => m.material.uniforms.res.value.set(W, H)); widths();
}
/* ---- what is shown ---- */
let goals = [], pick = null, over = null;
function widths() { const few = goals.length < 400, k = wide ? 1 : .8; rays.material.uniforms.W.value = (few ? 1.7 : 1.1) * k; hot.material.uniforms.W.value = 2.6 * k; glow.material.uniforms.W.value = 11 * k; dots.material.size = few ? 2.1 : 1; }
function show(grow = true) {
  const gi = goalie(), g = GM.goalies[gi], base = GM.shots.filter((s) => (gi < 0 || s[0] === gi) && (at.str === "all" || s[4] === +at.str)), all = base.filter((s) => s[3]), count = {}; all.forEach((s) => { const k = typeOf(s); count[k] = (count[k] || 0) + 1; });
  if (at.type && !count[at.type]) at.type = ""; const shots = at.type ? base.filter((s) => typeOf(s) === at.type) : base; goals = at.type ? all.filter((s) => typeOf(s) === at.type) : all;
  const n = shots.length, m = goals.length, far = goals.map(feet), top = Math.max(1, ...Object.values(count));
  const pic = $("#smWho img"), src = g ? GRP_JERSEY.mug(GM.season.replace(/^(..)(..)-/, "$1$2$1"), g[2].split(",").pop().trim(), g[0]) : ""; if (pic.getAttribute("src") !== src) { pic.hidden = true; if (src) pic.src = src; else pic.removeAttribute("src"); }
  $("#smWho b").textContent = g ? who(g) : "All Goalies"; $("#gmGoalie").value = at.id; $("#smPro").hidden = !(g && byId.has(g[0]));
  sec.querySelectorAll("#smSet button").forEach((b) => b.setAttribute("aria-pressed", at[b.parentElement.dataset.k] === b.dataset.v));
  const was = document.activeElement?.dataset.ty; $("#smTypes").innerHTML = TYPES.filter(([k]) => count[k]).sort((a, b) => (b[0] !== "--gs-other") - (a[0] !== "--gs-other") || count[b[0]] - count[a[0]]).map(([k, t]) => `<button type="button" data-ty="${k}" aria-pressed="${at.type === k}" style="--c:var(${k});--w:${(100 * count[k] / top).toFixed(1)}%"><span>${t}</span><em>${count[k].toLocaleString()}</em><u></u></button>`).join(""); $("#smTypes").classList.toggle("one", !!at.type); if (was) sec.querySelector(`[data-ty="${was}"]`)?.focus();
  $("#smNums").innerHTML = [[n.toLocaleString(), "Shots"], [m.toLocaleString(), "Goals"], [n ? fmtSv(1 - m / n) : "–", "Save %"], [m ? Math.round(100 * far.filter((d) => d <= 20).length / m) + "%" : "–", "Goals inside 20\u00a0ft"], [m ? Math.round(far.reduce((a, b) => a + b, 0) / m) + " ft" : "–", "Average goal"]].map(([v, t]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("");
  cv.setAttribute("aria-label", `${m.toLocaleString()} goals on ${g ? g[1] : "every goalie"}, each drawn from where it was shot into the net`);
  hold(null); if (!R) return; dress(g ? g[2].split(",")[0].trim() : "");
  rays.geometry.dispose(); rays.geometry = shape(goals); const few = Math.min(1, 60 / Math.max(1, m)), u = rays.material.uniforms; u.lo.value = .035 + .2 * few; u.hi.value = .085 + .65 * few; if (grow && !calm) born = performance.now();
  const p = [], c = []; goals.forEach((s) => { const [x, z] = ends(s), k = tint[typeOf(s)]; p.push(x, .3, z); c.push(k.r, k.g, k.b); }); dots.geometry.dispose(); dots.geometry = new T.BufferGeometry(); dots.geometry.setAttribute("position", new T.Float32BufferAttribute(p, 3)); dots.geometry.setAttribute("color", new T.Float32BufferAttribute(c, 3)); widths();
}
const clock = (t) => String(t || "").replace(/^0(?=\d)/, ""), day = (d) => d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
function hold(s) {
  if (s === over) return; over = s; [glow, hot, ring].forEach((o) => { o.visible = !!s; }); pop.hidden = !s; cv.style.cursor = s ? "pointer" : ""; if (!s) return;
  hot.geometry.dispose(); hot.geometry = glow.geometry = shape([s]); const [x, z] = ends(s), g = GM.goalies[s[0]], k = typeOf(s); ring.position.set(x, .12, z);
  pop.style.setProperty("--c", `var(${k})`); pop.innerHTML = `<b>${esc(lastName(GM.shooters[s[6]] || "Goal"))}</b><span>${esc(SHOT_NAMES[GM.shotTypes[s[5]]] || "Shot")}, ${Math.round(feet(s))} ft</span><span>${day(GM.dates[s[7]])}, ${s[8] > 3 ? "OT" : ["", "1st", "2nd", "3rd"][s[8]]} ${clock(s[9])}</span>${at.id ? "" : `<span>On ${esc(lastName(g[1]))}, ${esc(g[2])}</span>`}`;
}
const v3 = new T.Vector3(), flat = (p) => { v3.copy(p).project(eye); return v3.z > 1 ? null : [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
function near(x, y, reach) { let best = null, d = reach; const ts = goals.length < 400 ? [0, .15, .3, .45] : [0]; for (const s of goals) for (const t of ts) { const q = flat(along(s, t)); if (!q) continue; const e = Math.hypot(q[0] - x, q[1] - y) + t * 8; if (e < d) { d = e; best = s; } } return best; }

/* ---- hands on ---- */
const spot = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let grab = null;
cv.addEventListener("pointerdown", (e) => { grab = { x: e.clientX, y: e.clientY, far: 0 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener("pointermove", (e) => {
  if (!grab) { if (e.pointerType === "mouse" && !swing && !pick) hold(near(...spot(e), 13)); return; }
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.far += Math.hypot(dx, dy); grab.x = e.clientX; grab.y = e.clientY; if (grab.far < 5) return; swing = null; if (still) { still = false; cam[0] += calm ? 0 : .05 * Math.sin(performance.now() / 5200); }
  cam[0] -= dx * .006; cam[1] = Math.max(.12, Math.min(1.44, cam[1] - (e.pointerType === "touch" ? 0 : dy * .005)));
});
cv.addEventListener("pointerup", (e) => { if (grab && grab.far < 5) { pick = near(...spot(e), e.pointerType === "mouse" ? 13 : 26); hold(pick); } grab = null; });
cv.addEventListener("pointercancel", () => { grab = null; }); cv.addEventListener("pointerleave", () => { if (!grab && !pick) hold(null); });
cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.max(.45, Math.min(1.35, zoom * Math.exp(e.deltaY * .0009))); }, { passive: false });
sec.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; pick = null; const k = b.parentElement.dataset.k;
  if (b.id === "smPro") openGoalie(+at.id); else if (b.dataset.ty) { at.type = at.type === b.dataset.ty ? "" : b.dataset.ty; show(); }
  else if (k) { at[k] = b.dataset.v; store.set("gm:" + k, at[k]); if (k === "cam") go(at.cam); show(k !== "cam"); } });
$("#smWho img").onload = (e) => { e.target.hidden = false; };
$("#gmGoalie").addEventListener("change", (e) => { at.id = e.target.value; store.set("gm:goalie", at.id); at.type = ""; pick = null; show(); });

/* ---- running: nothing is drawn while another view is open ---- */
let was = 0;
function frame(now) {
  requestAnimationFrame(frame); if (!cv.clientWidth) { W = 0; return; } if (Math.min(cv.clientWidth, innerWidth) !== W || Math.min(cv.clientHeight, innerHeight) !== H) size();   // never larger than the window, so it can't chase its own size
  if (now - was < 15) return; was = now;
  aim(now); const u = rays.material.uniforms, g = calm ? 1 : Math.min(1, (now - born) / 1400); u.time.value = now / 1000; u.grow.value = g; u.res.value.set(W, H); dots.material.opacity = (goals.length < 400 ? 1 : .8) * Math.min(1, g * 3) * (over ? .55 : 1); rays.material.uniforms.W.value = (goals.length < 400 ? 1.7 : 1.1) * (wide ? 1 : .8) * (over ? .75 : 1);
  R.render(sc, eye);
  if (over) { const q = flat(along(over, 0)); if (q) { const w = pop.offsetWidth, h = pop.offsetHeight; pop.style.transform = `translate(${Math.round(q[0] + 22 + w > W - (wide ? 225 : 10) ? q[0] - w - 22 : q[0] + 22)}px,${Math.round(Math.max(70, Math.min(H - h - 110, q[1] - h - 12)))}px)`; } }
}
show(); if (R) { size(); requestAnimationFrame(frame); }
// for its Share picture (zone-share.js): the words, and the rink as it stands now drawn at any size. The screen's own size is put back before the next frame
const still_ = (w, h) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; if (!R) return c; const was_ = wide; wide = true; R.setPixelRatio(1); R.setSize(w, h, false); eye.fov = Math.max(40, Math.min(66, 2 * 180 / PI * Math.atan(.5 * h / w))); eye.aspect = w / h; eye.clearViewOffset(); eye.updateProjectionMatrix(); aim(performance.now());
  const k = w / 1000, us = [rays, hot, glow].map((m) => m.material.uniforms), ws = us.map((u) => u.W.value); us.forEach((u, i) => { u.res.value.set(w, h); u.W.value = ws[i] * Math.max(1, k); }); us[0].grow.value = 1; R.render(sc, eye); c.getContext("2d").drawImage(cv, 0, 0);
  const at_ = over && (() => { v3.copy(along(over, 0)).project(eye); return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h]; })(); us.forEach((u, i) => { u.W.value = ws[i]; }); wide = was_; size(); c.goal = at_; return c;
};
(window.GZ_SHARE ||= {})["scoring-maps"] = () => { const g = GM.goalies[goalie()], name = (v) => (STR.find((s) => s[0] === v) || [])[1];
  return { kind: "maps", title: g ? who(g) : "All Goalies", team: g ? g[2].split(",").pop().trim() : "", season: GM.season, date: GM.asOf, str: at.str === "all" ? "" : name(at.str), nums: [...sec.querySelectorAll("#smNums div")].map((d) => [d.querySelector("dd").textContent, d.querySelector("dt").textContent]),
    types: [...sec.querySelectorAll("#smTypes button")].map((b) => ({ name: b.querySelector("span").textContent, n: b.querySelector("em").textContent, color: getComputedStyle(sec).getPropertyValue(b.dataset.ty).trim(), off: !!at.type && b.dataset.ty !== at.type })), goal: over ? [...pop.children].map((e) => e.textContent) : null, draw: still_ }; };
window.SCORING_MAP = { at, goals: () => goals, spot: (s) => flat(along(s, 0)), cam };   // for checks
