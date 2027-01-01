/* Goalie Oracle on goalies.html (Goldy's picks, 2026-12-25): a ladder of light winding down a globe of stardust, best to worst.
   Every goalie who has played this season is on it; those with 150+ shots faced are ranked, the rest sit below the last rung.
   Opens on the turning orb with nobody picked. Names pop up as goalies swing to the front. Pick a stat and the ladder re-sorts.
   Click a goalie (or search, or use the arrow keys) to lock on: their NHL headshot (Goldy's exception for this view) sits inside
   a galaxy with one dot per shot faced. The count of shots and goals in each danger band is real; where a dot sits in its band is not
   a rink location. The frame's light follows the spin, and takes the color of the goalie you point at. It rests in jade:
   the gold frame belongs to the Oracles page.
   Data: oracle-hud-data.js (build_oracle_hud.py; Data courtesy of Natural Stat Trick) and impact-data.js (goals by situation, NHL feed).
   three.js loads the first time the view opens; without 3D the same ladder shows as a list. */
(function () {
  const root = document.getElementById("go"), D = window.ORACLE_HUD; if (!root || !D || !D.goalies.length) return;
  const sec = root.closest("section"), $ = (c) => root.querySelector(".go-" + c), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fx = (f) => (v) => v == null ? "–" : f(v);
  const sg = fx((v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1)), sv = fx((v) => v.toFixed(3).replace(/^0/, "")), one = fx((v) => v.toFixed(1));
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const imp = Object.fromEntries(((window.IMPACT || {}).goalies || []).map((g) => [g[0], g[7].map((c) => c[2] - c[1])]));
  const ALL = [...D.goalies, ...(D.more || [])].map((g) => g.n);   // last names in capitals, as on every GoalieZone view
  const G = D.goalies.map((g) => ({ ...g, rk: 1 })).concat((D.more || []).map((g) => ({ ...g, rk: 0 }))).map((g) => ({
    ...g, reb: g.reb60, xps: g.xgs == null ? null : 100 * g.xgs, imp: imp[g.id], rec: g.w == null ? "" : `${g.w}-${g.l}-${g.otl}`,
    bd: [["hdn", "hd"], ["mdn", "md"], ["ldn", "ld"]].map(([n, s]) => [g[n] || 0, g[s] == null ? 0 : Math.round(g[n] * (1 - g[s]))]),
    who: GRP_JERSEY.short(g.n, ALL), hist: (g.h || []).map((v, i) => [D.days[i], v]).filter((d) => d[1] != null) }));
  const N = G.length, KN = D.goalies.length, K1 = Math.max(1, KN - 1);

  // skill: more is better. The last three are context: what a goalie faced, not how well they played
  const L = { gsaa: ["GSAA", sg, "Goals Saved Above Average"], gsax: ["GSAx", sg, "Goals Saved Above Expected"], hd: ["HD", sv, "High-Danger Save %"], md: ["MD", sv, "Medium-Danger Save %"], ld: ["LD", sv, "Low-Danger Save %"],
    sa60: ["Workload", one, "Shots faced per 60", 1], xps: ["Shot quality", (v) => one(v) + (v == null ? "" : "%"), "Goal chance per shot faced", 1], reb: ["Rebounds", one, "Rebound attempts against per 60", 1] };
  const rank = {}, sorted = {};
  for (const k of [...Object.keys(L), "gsar", "war"]) { const R = G.filter((g) => g.rk && g[k] != null); sorted[k] = R.map((g) => g[k]).sort((a, b) => a - b); rank[k] = G.map((g) => !g.rk ? 999 : g[k] == null ? KN : 1 + R.filter((o) => o[k] > g[k]).length); }
  const TONE = ["#ff4b57", "#ffb03a", "#45c4d6", "#2fe08a"], CTX = ["#33443f", "#7d6b3f", "#c9a45c", "#fff0c0"];   // by quarter of the league
  const tone = (i, k) => !G[i].rk ? "#5d6f6a" : (L[k] && L[k][3] ? CTX : TONE)[Math.min(3, Math.floor(4 * (KN - rank[k][i]) / KN))];
  const order = (k) => { const a = G.map((g, i) => i); return a.filter((i) => G[i].rk).sort((x, y) => rank[k][x] - rank[k][y]).concat(a.filter((i) => !G[i].rk).sort((x, y) => G[y].sa - G[x].sa)); };

  const asOf = document.getElementById("go-asof"); if (asOf) asOf.textContent = new Date(D.asOf + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" });

  // the first time the view opens
  let begun = false;
  const begin = () => { if (begun || !root.getBoundingClientRect().width) return; begun = true;
    import("./vendor/three/three.module.min.js").then(orb).catch((e) => { console.warn("Goalie Oracle: no 3D here, showing the list", e); flat(); }); };
  new MutationObserver(begin).observe(sec, { attributes: true, attributeFilter: ["class"] }); addEventListener("resize", begin); begin();

  function flat() {
    root.classList.add("flat"); root.classList.remove("open");
    $("stage").innerHTML = `<ol class="go-list">${order("gsaa").map((i, n) => `<li><button type="button" data-g="${i}" style="--c:${tone(i, "gsaa")}"><i>${G[i].rk ? n + 1 : ""}</i><span>${esc(G[i].who)}</span><b>${sg(G[i].gsaa)}</b></button></li>`).join("")}</ol>`;
    $("stage").insertAdjacentHTML("afterbegin", `<p class="go-who" style="margin:0 0 12px">Goals saved above average, best to worst</p>`);
    $("stage").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b && window.openGoalie && G[+b.dataset.g].id) window.openGoalie(G[+b.dataset.g].id); });
  }

  function orb(T) {
    const V = (x, y, z) => new T.Vector3(x, y, z), st = $("stage"), cv = $("cv"), dash = $("dash"), tip = $("tip"), face = $("face"), tags = $("tags"), foot = $("foot"), res = $("res"), q0 = root.querySelector("input");
    let lens = "gsaa", sel = -1, hov = -1, aim = -1, W = 0, H = 0, wide = true, state = { yaw: 0, sel: -1, aim: null, color: null };

    // ---------- scene ----------
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio));
    const S = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .1, 50), ball = new T.Group(); cam.position.z = 6.4; S.add(ball);
    const add = { transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }, U = { px: { value: 1 }, far: { value: .22 } };
    // a point with a hard bright center and a soft glow around it; the far side of the globe fades
    const dotsM = new T.ShaderMaterial({ ...add, uniforms: U,
      vertexShader: "attribute vec4 col;attribute float size;uniform float px,far;varying vec4 c;float fade(float z){return mix(far,1.,smoothstep(-7.0,-5.7,z));}void main(){vec4 m=modelViewMatrix*vec4(position,1.);c=vec4(col.rgb,col.a*fade(m.z));gl_PointSize=size*px/-m.z;gl_Position=projectionMatrix*m;}",
      fragmentShader: "varying vec4 c;void main(){const float g=.2;float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(g+.06,g-.06,d);float glow=pow(max(0.,1.-d),2.6)*.55;gl_FragColor=vec4(mix(c.rgb,vec3(1.),core*smoothstep(g,0.,d)*.75),c.a*max(core,glow));}" });
    const cloud = (n) => { const g = new T.BufferGeometry(); for (const [k, s] of [["position", 3], ["col", 4], ["size", 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s)); const p = new T.Points(g, dotsM); p.frustumCulled = false; ball.add(p); return { pos: g.attributes.position, col: g.attributes.col, size: g.attributes.size }; };
    // seats: equal steps along one coil winding down the globe, the best at the crown, everyone under 150 shots below the last rung
    const TURNS = 6.5, coil = (u) => { const y = .985 - 1.5 * u, w = Math.sqrt(1 - y * y), a = Math.PI * 2 * TURNS * Math.acos(y) / Math.acos(-.515); return V(Math.sin(a) * w, y, Math.cos(a) * w); };
    const rung = (() => { const n = 4000, p = [coil(0)], at = [0]; let len = 0; for (let i = 1; i <= n; i++) { p.push(coil(i / n)); at.push(len += p[i].distanceTo(p[i - 1])); } return (f) => { const t = f * len; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; at[m] < t ? lo = m : hi = m; } return p[lo].clone().lerp(p[hi], (t - at[lo]) / (at[hi] - at[lo] || 1)).normalize(); }; })();
    const seatOf = (k) => { const s = []; order(k).forEach((i, n) => { if (n < KN) s[i] = rung(n / K1); else { const y = -.74 - .22 * (n - KN + .5) / (N - KN), a = n * 2.399963, w = Math.sqrt(1 - y * y); s[i] = V(Math.sin(a) * w, y, Math.cos(a) * w); } }); return s; };
    const TILT = .5; let seats = seatOf(lens), lad = order(lens);
    const dirs = seats.map((d) => d.clone()), Q = new T.Quaternion(), col = new T.Color(), cur = G.map(() => new T.Color("#8fc7ba")), lit = new Float32Array(N).fill(1), open = new Float32Array(N);
    const nodes = cloud(N), run = cloud(4), DN = 2600, dust = cloud(DN), BN = 720, bead = cloud(BN);
    for (let i = 0; i < DN; i++) { const y = 1 - 2 * (i + .5) / DN, w = Math.sqrt(1 - y * y), a = i * 2.399963; dust.pos.array.set([Math.cos(a) * w * .955, y * .955, Math.sin(a) * w * .955], i * 3); dust.size.array[i] = .013 + .014 * ((i * .618) % 1); }
    for (let i = 0; i < BN; i++) { bead.pos.array.set(rung(i / (BN - 1)).toArray(), i * 3); bead.size.array[i] = .024; }
    const soft = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.3, .36], [.65, .08], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
    const haze = new T.Sprite(new T.SpriteMaterial({ ...add, map: soft, color: "#2a8a72", opacity: .2 })); haze.scale.setScalar(3.6); haze.renderOrder = -2; S.add(haze);
    const hc = $("hud"), GR = .96; let hx = hc.getContext("2d");

    // ---------- turning ----------
    const level = () => { const f = V(0, 0, 1).applyQuaternion(q.clone().invert()); return new T.Quaternion().setFromEuler(new T.Euler(TILT, -Math.atan2(f.x, f.z), 0)); };
    let q = new T.Quaternion().setFromEuler(new T.Euler(TILT, 0, 0)), goal = null, vx = 0, vy = 0, drag = null, moved = 0, ox = 0, oy = 0, tx = 0, ty = 0, zoom = 1, tz = 1, dim = 1;
    const spin = (dx, dy) => { q.premultiply(Q.setFromAxisAngle(V(0, 1, 0), dx)); q.premultiply(Q.setFromAxisAngle(V(1, 0, 0), dy)); };
    function place() { tx = sel >= 0 && wide ? -(W * .5 - (W - 408) * .5 - 4) : 0; ty = wide ? (sel >= 0 ? -H * .02 : H * .02) : 0; tz = sel >= 0 ? (wide ? .98 : 1.2) : wide ? 1.22 : 1.3; }   // middle, or left of the dashboard
    function size() {
      const w = root.clientWidth; if (!w) { W = 0; return; } wide = w > 845; root.classList.toggle("nar", !wide);
      const r = st.getBoundingClientRect(); W = r.width; H = wide ? r.height : 440; R.setSize(W, H, false); cv.style.height = H + "px"; cam.aspect = W / H;
      const d = Math.min(2, devicePixelRatio); hc.width = W * d; hc.height = H * d; hc.style.height = H + "px"; hx.setTransform(d, 0, 0, d, 0, 0); place();
    }
    const at = (i, r) => { const p = dirs[i].clone().multiplyScalar(r).applyQuaternion(q).add(ball.position), f = p.z, s = p.project(cam); return [(s.x + 1) / 2 * W, (1 - s.y) / 2 * H, f]; };
    const rad = () => (H / 2) / Math.tan(cam.fov * Math.PI / 360);
    let last = 0;
    function frame(t) {
      requestAnimationFrame(frame); if (!W || document.hidden) return; const box = root.getBoundingClientRect(); if (box.bottom < 0 || box.top > innerHeight) return;
      const dt = Math.min(3, (t - last) / 16.7 || 1); last = t; const ez = (k) => calm ? 1 : 1 - Math.pow(1 - k, dt), e = ez(.09), e2 = ez(.07);   // the same speed on every screen
      if (goal) { q.slerp(goal, ez(.075)); if (q.angleTo(goal) < .004 && !drag) { q.copy(goal); if (sel < 0) goal = null; } } else if (!drag) { spin(vx * dt, vy * dt); vx *= Math.pow(.94, dt); vy *= Math.pow(.94, dt); if (!calm && hov < 0) q.multiply(Q.setFromAxisAngle(V(0, 1, 0), .0019 * dt)); }
      ox += (tx - ox) * e; oy += (ty - oy) * e; zoom += (tz - zoom) * e;
      cam.fov = 27 / zoom * (W < 520 ? 1.15 : 1); cam.setViewOffset(W, H, -ox, -oy, W, H); cam.updateProjectionMatrix(); ball.quaternion.copy(q); ball.position.y = calm ? 0 : Math.sin(t * .0008) * .018;
      haze.position.set(0, ball.position.y, -1); U.px.value = R.domElement.height / 2 / Math.tan(cam.fov * Math.PI / 360);
      for (let i = 0; i < N; i++) {
        const d = dirs[i], g = G[i], on = i === sel || i === hov || i === aim; if (d.distanceToSquared(seats[i]) > 1e-7) d.lerp(seats[i], ez(.06));
        cur[i].lerp(col.set(tone(i, lens)), e2); lit[i] += ((sel >= 0 && i !== sel ? .2 : 1) - lit[i]) * e2; open[i] += ((i === sel ? 1 : 0) - open[i]) * e2;
        const c = cur[i], top = g.rk ? 1 - (rank[lens][i] - 1) / K1 : 0; nodes.pos.array.set([d.x, d.y, d.z], i * 3);
        nodes.size.array[i] = (g.rk ? .13 + .13 * top * top : .09) * (on ? 1.5 : 1); nodes.col.array.set([c.r, c.g, c.b, lit[i] * (i === sel ? 1 - open[i] : g.rk ? 1 : .6)], i * 4);
      }
      dim += ((sel >= 0 ? .3 : 1) - dim) * e2;
      for (let n = 0; n < 4; n++) { const u = 1 - ((calm ? .5 : t * .000035) + n / 4) % 1, d = rung(u); run.pos.array.set([d.x, d.y, d.z], n * 3); run.size.array[n] = .06; run.col.array.set([1, .95, .82, .8 * dim * Math.sin(Math.PI * u)], n * 4); }
      for (let i = 0; i < DN; i++) { const tw = calm ? .6 : .45 + .35 * Math.sin(t * .0011 + i * 1.7); dust.col.array.set([.56, .86, .76, tw * (i % 7 ? .35 : 1) * (.5 + .5 * dim) * 1.15], i * 4); }
      for (let i = 0; i < BN; i++) { const c = cur[lad[Math.round(i / (BN - 1) * (KN - 1))]]; bead.col.array.set([c.r, c.g, c.b, .75 * dim], i * 4); }
      dust.col.needsUpdate = bead.col.needsUpdate = true; for (const c of [nodes, run]) c.pos.needsUpdate = c.col.needsUpdate = c.size.needsUpdate = true;
      R.render(S, cam); overlay(t);
      const f = V(0, 0, 1).applyQuaternion(q), i = hov >= 0 ? hov : aim >= 0 ? aim : sel; let th = null; if (i >= 0 && i !== sel) { const [x, y] = at(i, 1); th = Math.atan2(x - W / 2, (y - H / 2) * W / H); }
      state = { yaw: Math.atan2(f.x, f.z), sel, aim: th, color: i >= 0 ? tone(i, i === sel ? "gsaa" : lens) : null };
    }

    // ---------- names pop up on hairline leaders as goalies swing around to the front, and leave as they turn away ----------
    let shown = [], nextAt = 0;
    const callouts = () => { shown = []; nextAt = 0; tags.innerHTML = ""; };
    function crew(t) {
      for (const p of shown) p.want = sel < 0 && at(p.i, 1)[2] > .22 ? 1 : 0;
      shown = shown.filter((p) => { if (!p.want && p.o < .02) { p.b.remove(); return false; } return true; });
      if (sel >= 0 || t < nextAt || shown.filter((p) => p.want).length >= 6) return; nextAt = t + (calm ? 0 : 420);
      const cx = W / 2 + ox, have = new Set(shown.map((p) => p.i)), n = { "-1": 0, 1: 0 }; for (const p of shown) if (p.want) n[p.side]++;
      let best = null;   // well around to the front, three a side, not on top of another name, better goalies first
      for (let i = 0; i < N; i++) { if (!G[i].rk || have.has(i)) continue; const [x, y, d] = at(i, 1); if (d < .4) continue; const side = x < cx ? -1 : 1; if (n[side] >= 3 || shown.some((p) => p.want && p.side === side && Math.abs(p.y - y) < 46)) continue; const s = rank[lens][i] - (side < 0 ? 14 : 0); if (!best || s < best.s) best = { i, side, s, y }; }
      if (!best) return; const g = G[best.i], b = document.createElement("button"); b.type = "button"; b.dataset.i = best.i; b.style.opacity = 0;
      b.innerHTML = `<b>${esc(g.who)}</b><small><i>${rank[lens][best.i]}</i> <span style="color:${tone(best.i, lens)}">${L[lens][1](g[lens])}</span></small>`; tags.append(b); shown.push({ ...best, b, o: 0, want: 1, yy: null });
    }
    const ring = (x, y, r, c, w = 1) => { hx.beginPath(); hx.arc(x, y, r, 0, 7); hx.strokeStyle = c; hx.lineWidth = w; hx.stroke(); };
    function overlay(t) {
      hx.clearRect(0, 0, W, H); const cx = W / 2 + ox, cy = H / 2 + oy - ball.position.y * rad() / 6.4, Rg = GR * rad() / Math.sqrt(6.4 * 6.4 - GR * GR), Rr = Rg * 1.2;
      if (sel >= 0) {
        const [ax, ay] = at(sel, 1), k = Math.min(1, Math.max(0, open[sel] * 1.6 - .3)), d = 2 * Rg * (wide ? .19 : .22), x = ax + (cx - ax) * k, y = ay + (cy - ay) * k;
        for (const [p, v] of [["left", x + "px"], ["top", y + "px"], ["width", d + "px"], ["height", d + "px"], ["opacity", Math.min(1, k * 1.6)]]) face.style[p] = v; galaxy(x, y, d / 2, Rg, k, t);
      } else if (hov >= 0) { const [x, y] = at(hov, 1); tip.style.left = x + "px"; tip.style.top = y + "px"; ring(x, y, 13, "#eaf6f1b0"); }
      if (!wide) return; crew(t);
      for (const p of shown) { [p.x, p.y] = at(p.i, 1); p.o += ((hov >= 0 && hov !== p.i ? .25 : 1) * p.want - p.o) * (calm ? 1 : .09); }
      for (const s of [-1, 1]) { let above = 112; shown.filter((p) => p.side === s).sort((a, b) => a.y - b.y).forEach((p) => { const y = Math.max(cy + Math.max(-1, Math.min(1, (p.y - cy) / Rg)) * Rr * .92, above + 42); above = y; p.yy = p.yy == null || calm ? y : p.yy + (y - p.yy) * .14; }); }
      for (const p of shown) {
        const s = p.side, w = p.b.offsetWidth, x = cx + s * Math.min(W / 2 - 16 - w, Math.max(Rg * .62, Math.sqrt(Math.max(0, Rr * Rr - (p.yy - cy) ** 2))) + 26), a = Math.atan2(p.yy - p.y, x - s * 12 - p.x), g = 11;
        p.b.style.cssText = `left:${s < 0 ? x - w : x}px;top:${p.yy}px;opacity:${p.o};text-align:${s < 0 ? "right" : "left"}`;
        hx.globalAlpha = p.o * .75; hx.strokeStyle = "#cfe9e0"; hx.lineWidth = 1; hx.beginPath(); hx.moveTo(p.x + Math.cos(a) * g, p.y + Math.sin(a) * g); hx.lineTo(x - s * 14, p.yy); hx.lineTo(x - s * 4, p.yy); hx.stroke(); ring(p.x, p.y, g, "#cfe9e0"); hx.globalAlpha = 1;
      }
    }

    // ---------- the locked-on goalie's season: one dot per shot faced, high danger closest in, low danger farthest out; white dots went in ----------
    const BAND = [["hd", "High danger"], ["md", "Medium danger"], ["ld", "Low danger"]], puff = {}, MOST = Math.max(...G.map((g) => g.sa)), mono = getComputedStyle(root).getPropertyValue("--f-data") || "monospace";
    const dot = (c) => puff[c] ||= (() => { const k = document.createElement("canvas"); k.width = k.height = 48; const x = k.getContext("2d"), g = x.createRadialGradient(24, 24, 0, 24, 24, 24); g.addColorStop(0, "#fff"); g.addColorStop(.2, c); g.addColorStop(.42, c); g.addColorStop(.5, c + "55"); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, 48, 48); return k; })();
    let gal = null;
    function plan(i) {   // shots Natural Stat Trick gives no danger level go on the outside in gray
      const g = G[i], sum = (n) => g.bd.reduce((a, b) => a + b[n], 0), pts = [], bands = []; let j = 0;
      [...g.bd, [Math.max(0, g.sa - sum(0)), Math.max(0, g.ga - sum(1))]].forEach(([n, ga], b) => { const c = b < 3 && g.rk ? tone(i, BAND[b][0]) : "#6f837d", from = j; for (let k = 0; k < n; k++, j++) pts.push([j, b, Math.floor((k + .5) * ga / n + .5) !== Math.floor((k - .5) * ga / n + .5) ? "#ffffff" : c]); bands.push([from, j, n, ga]); });
      return { i, pts, bands };
    }
    function galaxy(x, y, r0, Rg, k, t) {
      if (!gal || gal.i !== sel) gal = plan(sel); const R0 = r0 + 13, room = (Rg * .93) ** 2 - R0 * R0, rAt = (j, b) => Math.sqrt(R0 * R0 + room * .8 * j / MOST) + b * Rg * .028, ease = 1 - (1 - k) ** 3, turn = calm ? 0 : t * .00004;
      const sh = hx.createRadialGradient(x, y, 0, x, y, Rg); sh.addColorStop(0, `rgba(5,11,11,${.92 * k})`); sh.addColorStop(.8, `rgba(5,11,11,${.8 * k})`); sh.addColorStop(1, "rgba(5,11,11,0)"); hx.fillStyle = sh; hx.beginPath(); hx.arc(x, y, Rg, 0, 7); hx.fill();
      const s = Math.sqrt(Math.PI * room * .8 / MOST) * 1.25; hx.globalCompositeOperation = "lighter";
      for (const [j, b, c] of gal.pts) { const r = R0 + (rAt(j + .5, b) - R0) * ease, a = j * 2.399963 + turn + (1 - ease) * 1.6, w = c === "#ffffff", z = s * (w ? 1.3 : 1); hx.globalAlpha = k * (w ? 1 : .78); hx.drawImage(dot(c), x + Math.cos(a) * r - z / 2, y + Math.sin(a) * r - z / 2, z, z); }
      hx.globalCompositeOperation = "source-over"; hx.globalAlpha = 1; if (!wide) return;
      hx.font = "500 11.5px " + mono; hx.textBaseline = "middle"; hx.textAlign = "center";
      gal.bands.slice(0, 3).forEach(([from, to, n, ga], b) => { if (!n) return; const lx = x + [0, -128, 128][b], ly = y + Rg + 34, rr = rAt((from + to) / 2, b), off = Math.max(-rr * .8, Math.min(rr * .8, lx - x)), px = x + off, py = y + Math.sqrt(rr * rr - off * off);
        hx.globalAlpha = k * .8; hx.strokeStyle = "#e6f5ef"; ring(px, py, 6, "#e6f5ef"); hx.beginPath(); hx.moveTo(px, py + 6); hx.lineTo(lx, y + Rg + 8); hx.lineTo(lx, ly - 10); hx.stroke(); hx.globalAlpha = k; hx.fillStyle = "#eef4f2"; hx.fillText(BAND[b][1], lx, ly); hx.fillStyle = "#a9bab6"; hx.fillText(`${n} ${n === 1 ? "shot" : "shots"}, ${ga} in`, lx, ly + 16); }); hx.globalAlpha = 1;
    }

    // ---------- dashboard ----------
    const strip = (i, k) => { const g = G[i], a = sorted[k]; if (g[k] == null || a.length < 2) return ""; const lo = a[0], hi = a[a.length - 1], x = (v) => Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo || 1))).toFixed(1);
      return `<div class="go-row" style="--c:${tone(i, k)}"><span>${L[k][2]}</span><b>${L[k][1](g[k])}</b><em>${!g.rk ? "" : ord(rank[k][i]) + (L[k][3] ? " most" : "")}</em><div class="go-sp">${a.map((v) => `<i style="left:${x(v)}%"></i>`).join("")}<u style="left:${x(a[a.length >> 1])}%"></u><s style="left:${x(g[k])}%"></s></div></div>`; };
    function trend(h) { const w = 300, t = 84, v = h.map((d) => d[1]), lo = Math.min(0, ...v), hi = Math.max(1, ...v), x = (i) => 4 + i * (w - 12) / (h.length - 1), y = (n) => 8 + (hi - n) / (hi - lo) * (t - 16), p = v.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(""), z = v.length - 1;
      return `<svg viewBox="0 0 ${w} ${t}" role="img" aria-label="GSAx from ${sg(v[0])} to ${sg(v[z])}"><path class="z" d="M4 ${y(0)}H${w - 4}"/><path class="ar" d="${p}L${x(z)} ${y(0)}L4 ${y(0)}Z"/><path class="ln" d="${p}"/><circle cx="${x(z)}" cy="${y(v[z])}" r="4"/></svg><p><span>${h[0][0].slice(5).replace("-", "/")}</span><span>${h[z][0].slice(5).replace("-", "/")}</span></p>`; }
    const SIT = ["Penalty kill", "Close, late", "Close, early", "Two-goal game", "Blowout"], IMX = Math.max(1, ...G.flatMap((g) => (g.imp || []).map(Math.abs)));   // same order as impact-data.js
    const press = (g) => g.imp ? "<p>Goals Saved Above Expected, by game situation</p>" + g.imp.map((v, i) => `<div class="go-pr"><span>${SIT[i]}</span><i><u style="${v < 0 ? "right" : "left"}:50%;width:${(50 * Math.abs(v) / IMX).toFixed(1)}%;background:${v < 0 ? TONE[0] : TONE[3]}"></u></i><b>${sg(v)}</b></div>`).join("") : "<p>Not enough shots yet</p>";
    function peers(i) { if (!G[i].rk) return ""; const o = order("gsaa").slice(0, KN), a = Math.max(0, Math.min(KN - 5, o.indexOf(i) - 2));   // the two right above and the two right below
      return `<h4>Value ladder, GSAA</h4><div class="go-lad">${o.slice(a, a + 5).map((k) => `<button type="button" data-i="${k}" style="--c:${tone(k, "gsaa")}"${k === i ? ' aria-current="true"' : ""}><i>${rank.gsaa[k]}</i><span>${esc(G[k].who)}</span><b>${sg(G[k].gsaa)}</b></button>`).join("")}</div>`; }
    const fold = (t, h) => `<div class="go-fold"><button type="button" class="go-fd" aria-expanded="false">${t}</button><div class="go-pop"><div>${h}</div></div></div>`;
    const movers = () => !D.movers ? "" : [["hot", "Hot this week"], ["cold", "Cold this week"], ["up", "Climbers"], ["down", "Fallers"]].map(([k, t]) => { const mv = k === "up" || k === "down";
      return fold(t, `<p>${mv ? "Places moved in GSAx" : "GSAx"}, last 7 days</p>` + (D.movers[k].map((r) => `<button type="button" data-i="${G.findIndex((g) => g.n === r.n)}">${esc(GRP_JERSEY.short(r.n, ALL))}<b class="go-${k}">${mv ? (r.rk > 0 ? "▲" : "▼") + Math.abs(r.rk) : sg(r.d)}</b></button>`).join("") || "<p>Nobody this week</p>")); }).join("");
    function bar() {
      $("lens").innerHTML = Object.keys(L).map((k) => `<button type="button" data-l="${k}" aria-pressed="${k === lens}">${L[k][0]}</button>`).join("");
      $("key").innerHTML = sel >= 0 ? "<b>Every shot faced</b><i></i><span>Goal against</span>" : `<b>${L[lens][2]}</b><span>${L[lens][3] ? "most to least" : "best to worst"}</span>`;
    }
    function pick(i) {
      const had = root.contains(document.activeElement); aim = hov = -1; sel = i; tip.hidden = true; root.classList.toggle("open", i >= 0); place(); bar();
      if (i < 0) { callouts(); goal = level(); dash.innerHTML = ""; foot.innerHTML = movers(); }
      else {
        const g = G[i], f = Q.setFromUnitVectors(seats[i].clone().normalize(), V(0, 0, 1)).clone(), up = V(0, 1, 0).applyQuaternion(f); goal = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.atan2(up.x, up.y)).multiply(f);
        face.style.setProperty("--c", tone(i, "gsaa"));
        face.innerHTML = `<b>${esc(g.n.split(" ").map((w) => w[0]).join("").slice(0, 2))}</b>` + (g.id ? `<img src="https://assets.nhle.com/mugs/nhl/${esc(D.season)}/${esc(g.t)}/${g.id}.png" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : "");
        dash.innerHTML = `<button type="button" class="go-x" aria-label="Back to the whole league">×</button><h3>${esc(g.who)}</h3><p class="go-who">${esc(g.t)} · ${g.gp} GP${g.rec ? " · " + g.rec : ""}${g.c ? " · catches " + esc(g.c) : ""}</p>
          <div class="go-big" style="--c:${tone(i, "gsaa")}"><b>${sg(g.gsaa)}</b><span>Goals Saved Above Average<em>${g.rk ? ord(rank.gsaa[i]) + " of " + KN : `Not ranked yet: ${g.sa} shot${g.sa === 1 ? "" : "s"}`}</em></span></div>
          <div class="go-two"><div><b>${sg(g.gsax)}</b><span>Above Expected${g.rk ? " · " + ord(rank.gsax[i]) : ""}</span></div><div><b>${sg(g.gsar)}</b><span>Above Replacement${g.rk ? " · " + ord(rank.gsar[i]) : ""}</span></div><div><b>${sg(g.war)}</b><span>WAR${g.rk ? " · " + ord(rank.war[i]) : ""}</span></div></div>
          <h4>Against the league</h4>${["hd", "md", "ld"].map((k) => strip(i, k)).join("")}<h4>What they face</h4>${["sa60", "xps", "reb"].map((k) => strip(i, k)).join("")}${peers(i)}`;
        foot.innerHTML = fold("GSAx trend", `<div class="go-tr">${g.hist.length > 1 ? trend(g.hist) : "<p>Too few days yet</p>"}</div>`) + fold("Under pressure", press(g));
      }
      if (had && !root.contains(document.activeElement)) st.focus({ preventScroll: true });   // the button just pressed is gone: keep the arrow keys and Escape working
    }

    // ---------- pointing, dragging, typing ----------
    function hit(e) { if (sel >= 0) return -1; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let m = -1, d = 28 * 28; for (let i = 0; i < N; i++) { const [a, c, z] = at(i, 1); if (z < .12) continue; const k = (a - x) ** 2 + (c - y) ** 2; if (k < d) { d = k; m = i; } } return m; }
    cv.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => {
      if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 5 && sel < 0) { goal = null; vx = dx * .005; vy = dy * .005; spin(vx, vy); } drag = [e.clientX, e.clientY]; return; }
      const h = hit(e); if (h === hov) return; hov = h; cv.style.cursor = h < 0 ? "grab" : "pointer"; tip.hidden = h < 0 || sel >= 0;
      if (h >= 0) tip.innerHTML = `<b>${esc(G[h].who)}</b> ${esc(G[h].t)}<span>${L[lens][0]} ${L[lens][1](G[h][lens])} · ${G[h].rk ? ord(rank[lens][h]) : G[h].gp + " GP"}</span>`;
    });
    cv.addEventListener("pointerup", (e) => { drag = null; if (moved < 6) { const h = hit(e); h >= 0 ? pick(h) : sel >= 0 && pick(-1); } });
    cv.addEventListener("pointercancel", () => { drag = null; });
    cv.addEventListener("pointerleave", () => { if (!drag) { hov = -1; tip.hidden = true; } });
    // a name in a list or on a leader counts as pointing at that goalie
    for (const [on, off] of [["pointerover", "pointerout"], ["focusin", "focusout"]]) { root.addEventListener(on, (e) => { const b = e.target.closest("[data-i]"); if (b) aim = +b.dataset.i; }); root.addEventListener(off, (e) => { if (e.target.closest("[data-i]")) aim = -1; }); }
    const clear = () => { res.innerHTML = ""; q0.value = ""; };
    document.addEventListener("click", (e) => { if (!e.target.closest(".go-find")) res.innerHTML = ""; const fd = e.target.closest(".go-fd"); root.querySelectorAll(".go-fd").forEach((b) => b.setAttribute("aria-expanded", b === fd && b.getAttribute("aria-expanded") !== "true")); });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-i]"), l = e.target.closest("[data-l]");
      if (b) { pick(+b.dataset.i); clear(); if (!wide) root.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }); }
      else if (e.target.closest(".go-x")) pick(-1);
      else if (l) { lens = l.dataset.l; seats = seatOf(lens); lad = order(lens); if (sel >= 0) pick(-1); else { bar(); callouts(); } root.querySelector(`[data-l="${lens}"]`).focus({ preventScroll: true }); }
    });
    root.addEventListener("keydown", (e) => {
      if (e.target === q0) { if (e.key === "Enter") res.querySelector("button")?.click(); if (e.key === "Escape") clear(); return; }
      const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (e.key === "Escape" && sel >= 0) pick(-1);
      if (n) { e.preventDefault(); const o = order(lens); pick(o[((sel < 0 ? (n > 0 ? -1 : 0) : o.indexOf(sel)) + n + N) % N]); }   // down and up the ladder
    });
    const bare = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    q0.addEventListener("input", () => { const v = bare(q0.value.trim()); const m = v ? G.map((g, i) => [g, i]).filter(([g]) => bare(g.n + " " + g.t).includes(v)).slice(0, 7) : [];
      res.innerHTML = !v ? "" : m.map(([g, i]) => `<button type="button" data-i="${i}">${esc(g.who)}<small>${esc(g.t)}</small></button>`).join("") || "<p>No NHL games this season</p>"; });

    // for its Share picture (zone-share.js): the words, and the globe or the goalie's season of shots drawn at any size
    const pen = (w, fn) => { const c = document.createElement("canvas"); c.width = c.height = w; const was = hx, big = wide; hx = c.getContext("2d"); wide = false; try { fn(c); } finally { hx = was; wide = big; } return c; };
    const globe = (w) => pen(w, () => { R.setPixelRatio(1); R.setSize(w, w, false); cam.aspect = 1; cam.fov = 27 / 1.42; cam.clearViewOffset(); cam.updateProjectionMatrix(); U.px.value = w / 2 / Math.tan(cam.fov * Math.PI / 360); R.render(S, cam); hx.drawImage(cv, 0, 0); R.setPixelRatio(Math.min(2, devicePixelRatio)); size(); });
    (window.GZ_SHARE ||= {})["season-oracle"] = () => {
      const base = { date: D.asOf, season: String(D.season).replace(/^(\d{4})\d\d(\d\d)$/, "$1-$2"), credit: "Data: Natural Stat Trick" }, g = G[sel];
      if (!g) return { ...base, kind: "oracle", title: L[lens][2], note: L[lens][3] ? "Most to least" : "Best to worst", rows: order(lens).slice(0, 10).map((i) => ({ rank: rank[lens][i], name: G[i].n, team: G[i].t, value: L[lens][1](G[i][lens]), color: tone(i, lens) })), draw: globe };
      const row = (k) => ({ name: L[k][2], value: L[k][1](g[k]), rank: g.rk && g[k] != null ? ord(rank[k][sel]) + (L[k][3] ? " most" : "") : "", color: L[k][3] ? "#dfe8ea" : tone(sel, k), at: g[k] == null ? null : spread(k, g[k]) });
      return { ...base, kind: "season", name: g.n, id: g.id, team: g.t, note: `${g.gp} GP${g.rec ? ", " + g.rec : ""}`, main: [sg(g.gsaa), tone(sel, "gsaa"), g.rk ? `${ord(rank.gsaa[sel])} of ${KN}` : "Not ranked yet"], two: [["gsax", "Above Expected"], ["gsar", "Above Replacement"], ["war", "WAR"]].map(([k, t]) => [sg(g[k]), t, g.rk ? ord(rank[k][sel]) : ""]), rows: ["hd", "md", "ld", "sa60", "xps", "reb"].map(row), draw: (w) => pen(w, () => galaxy(w / 2, w / 2, w * .15, w / 2, 1, 0)) };
    };
    const spread = (k, v) => { const a = sorted[k], f = (x) => Math.max(0, Math.min(1, (x - a[0]) / (a[a.length - 1] - a[0] || 1))); return { all: a.map(f), me: f(v) }; };

    bar(); foot.innerHTML = movers(); size(); addEventListener("resize", size); new ResizeObserver(() => { if (root.clientWidth !== seen) { seen = root.clientWidth; size(); } }).observe(root); let seen = 0;
    requestAnimationFrame(frame); light(() => state);
  }

  /* The frame's light sits where the orb is facing, so it swings as the orb spins or is dragged. Point at a goalie and it swings to
     their side in their color; lock on and it flares, then holds it. */
  function light(read) {
    const c = $("fx"), x = c.getContext("2d"), PAD = 10, REST = [143, 219, 194]; let W = 0, H = 0, last = -1, kick = 0, prev = 0, th = null, tint = REST.slice(), hold = 0, lag = null, gap = 0;
    const size = (r) => { const d = Math.min(2, devicePixelRatio); gap = parseFloat(getComputedStyle(root).paddingLeft) - .5; W = r.width - 1.5; H = r.height - 1.5; c.width = (r.width + PAD * 2) * d; c.height = (r.height + PAD * 2) * d; c.style.width = r.width + PAD * 2 + "px"; c.style.height = r.height + PAD * 2 + "px"; x.setTransform(d, 0, 0, d, PAD * d, PAD * d); };
    const rgb = (a, k) => `rgb(${a.map((v) => Math.round(v + (255 - v) * k)).join()})`;
    requestAnimationFrame(function draw(t) {
      requestAnimationFrame(draw); if (document.hidden) return; const r = root.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return; if (Math.abs(r.width - 1.5 - W) > .5 || Math.abs(r.height - 1.5 - H) > .5) size(r);
      const o = read(), dt = Math.min(50, t - prev), e = calm ? 1 : 1 - Math.pow(.992, dt); prev = t; if (o.sel !== last) { if (o.sel >= 0 && !calm) kick = 1; last = o.sel; } kick *= Math.pow(.997, dt);
      const go = o.aim ?? (calm ? 0 : o.yaw), want = o.color ? [1, 3, 5].map((i) => parseInt(o.color.slice(i, i + 2), 16)) : REST; th = th === null ? go : th + Math.atan2(Math.sin(go - th), Math.cos(go - th)) * e;
      tint = tint.map((v, i) => v + (want[i] - v) * e); hold += ((o.color ? 1 : 0) - hold) * e;
      x.clearRect(-PAD, -PAD, W + PAD * 2 + 2, H + PAD * 2 + 2); x.globalCompositeOperation = "lighter"; const soft = rgb(tint, 0), core = rgb(tint, .35), hot = rgb(tint, .72);
      lag = lag === null ? th : lag + Math.atan2(Math.sin(th - lag), Math.cos(th - lag)) * e * .45;
      const pow = (a, b, dir) => { const k = Math.cos(Math.atan2(a - W / 2, (b - H / 2) * W / H) - dir); return Math.min(1, Math.pow(Math.max(0, k), 9 - 2.5 * hold) + .55 * (1 - .5 * hold) * Math.pow(Math.max(0, -k), 9) + .16 * hold + kick * .9); };
      const edge = (inset, f) => { const w = W - inset * 2, h = H - inset * 2; for (const [x0, y0, ux, uy, len] of [[inset, inset, 1, 0, w], [inset + w, inset, 0, 1, h], [inset + w, inset + h, -1, 0, w], [inset, inset + h, 0, -1, h]]) { const n = Math.round(len / 9); for (let i = 0; i < n; i++) { const u = len * i / n, z = len * (i + 1) / n; f(x0 + ux * u, y0 + uy * u, x0 + ux * z, y0 + uy * z); } } };
      const line = (inset, dir, coats) => edge(inset, (a, b, p, q) => { const v = pow((a + p) / 2, (b + q) / 2, dir); if (v < .01) return; x.beginPath(); x.moveTo(a, b); x.lineTo(p, q); for (const [w, al, col] of coats(v)) { x.globalAlpha = v * al; x.lineWidth = w; x.strokeStyle = col; x.stroke(); } });
      // two lines (Goldy's pick, "Double"): the inner one's light trails a beat behind
      line(0, th, (v) => [[16, .1, soft], [6, .26, soft], [2.2, 1, v > .75 ? hot : core]]); x.globalAlpha = .28; x.strokeStyle = soft; x.lineWidth = 1; x.strokeRect(gap, gap, W - gap * 2, H - gap * 2); line(gap, lag, () => [[8, .16, soft], [1.4, .95, core]]);
      x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
    });
  }
})();
