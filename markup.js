/* Markup (creasepad.html): a hands-on walkthrough for goalie video. Drops: mark each drop frame by frame (GRP drop definition v1, video-analysis-guide.html Step 7).
   Draw: lines, arrows and angles on a paused frame. Wireframe: place 13 joints; the frames between two wireframes are filled in. Workload: a log of drops per session.
   A video opened here stays on the visitor's own device: it is never uploaded. Marks and the log are kept in this browser. Look: coach-deck.css. */
(() => {
  const root = document.querySelector(".mu"), side = document.querySelector(".mus"); if (!root) return;
  const $ = (s) => root.querySelector(s) || side.querySelector(s), $$ = (s) => [...root.querySelectorAll(s), ...side.querySelectorAll(s)], v = $("video"), svg = $("#musvg");
  const KEY = "grp-markup-1", LOG = "grp-workload-1", esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const M = [["s", "Start", "The knee drive toward the ice begins."], ["c", "Contact", "The kneepad or knee lock first touches the ice."], ["r", "Recovery", "The goalie first starts coming up: a knee lifts off the ice or a skate plants to push up."], ["e", "Set", "The goalie is back in their stance."]];
  const TYPES = ["Butterfly", "Half Butterfly", "RVH / Post Play"], RATES = [1, .5, .25], FPS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 100, 119.88, 120, 240];
  const J = ["Mask", "Glove Shoulder", "Glove Elbow", "Glove", "Blocker Shoulder", "Blocker Elbow", "Blocker", "Glove Hip", "Glove Knee", "Glove Skate", "Blocker Hip", "Blocker Knee", "Blocker Skate"], BONES = [[0, 1], [0, 4], [1, 4], [1, 2], [2, 3], [4, 5], [5, 6], [1, 7], [4, 10], [7, 10], [7, 8], [8, 9], [10, 11], [11, 12]];
  const SAY = { pen: "Draw on the paused frame.", arrow: "Drag from where it starts to where it goes.", line: "Drag from one end to the other.", ring: "Drag out from the center.", angle: "Tap three points. The second one is the joint." };
  const clip = { src: v.getAttribute("src"), name: "Practice Clip", fps: 30 }, empty = () => ({ drops: [], ann: {}, wf: {}, trim: [null, null] });
  let fps = 30, id = "", name = "", D = empty(), undo = [], url = "", rate = .5, probing = false, mode = "drops", tool = "arrow", color = "#7fe3c4", live = null, grab = null;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, write = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch (e) { } };
  const save = () => { const a = read(KEY, {}); if (D.drops.length || Object.keys(D.ann).length || Object.keys(D.wf).length || D.trim.some((x) => x != null)) a[id] = D; else delete a[id]; write(KEY, a); };
  let want = null, sent = null; // a seek still on its way: quick steps add up, and the last one wins
  const frame = () => want ?? Math.max(0, Math.floor(v.currentTime * fps + .001)), last = () => Math.max(1, Math.floor((v.duration || 0) * fps) - 1), send = () => { sent = want; v.currentTime = (want + .5) / fps; }, seek = (f) => { v.pause(); const busy = want != null && v.seeking; want = Math.min(last(), Math.max(0, f)); if (!busy) send(); time(); };
  const a0 = () => D.trim[0] ?? 0, b0 = () => D.trim[1] ?? last(), clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`, num = (x, n) => x.toFixed(n).replace(/\.0+$/, "");
  const snap = () => { undo.push(JSON.stringify(D)); if (undo.length > 80) undo.shift(); }, say = (h) => { $(".say").innerHTML = h; }, no = () => { const t = $(".say"); t.classList.remove("no"); void t.offsetWidth; t.classList.add("no"); };
  const inTrim = (d) => { const f = d.c ?? d.s ?? 0; return f >= a0() && f <= b0(); }, hits = () => D.drops.filter((d) => d.c != null && inTrim(d)).sort((p, q) => p.c - q.c);

  /* ---------- drops ---------- */
  const open = () => { const d = D.drops[D.drops.length - 1]; return d && d.e == null ? d : null; };
  const next = () => { const d = open(); if (!d) return 0; const i = M.findIndex(([k], i) => d[k] == null && !M.slice(i + 1).some(([q]) => d[q] != null)); return i < 0 ? 0 : i; };
  const sec = (d, a, b) => d[a] != null && d[b] != null ? ((d[b] - d[a]) / fps).toFixed(2) : "–";
  const mark = (i) => {
    if (!v.duration) return; v.pause(); const f = frame(), k = M[i][0]; let d = open();
    if (d && (d[k] != null || M.slice(i + 1).some(([q]) => d[q] != null))) d = null; // a new drop starts
    if (i > 1 && (!d || d.c == null)) return no(); // recovery and set need a contact
    const before = d ? M.slice(0, i).map(([q]) => d[q]).filter((x) => x != null).pop() : undefined; if (before != null && f <= before) return no();
    snap(); if (d) d[k] = f; else D.drops.push({ [k]: f, t: 0 }); save(); draw();
  };

  /* ---------- draw and wireframe ---------- */
  const W = () => v.videoWidth || 1280, H = () => v.videoHeight || 720, u = () => Math.max(W(), H()) / 1140;
  const shape = (s) => {
    const p = s.p.map(([x, y]) => [x * W(), y * H()]), k = u(), at = `stroke="${s.c}" stroke-width="${4 * k}"`, seg = (a, b) => `<path d="M${a} L${b}" ${at}/>`;
    if (s.t === "pen") return `<path d="M${p.map((q) => q.map((n) => n.toFixed(1))).join(" L")}" ${at}/>`;
    if (s.t === "ring") { const r = p[1] ? Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) : 0; return `<circle cx="${p[0][0]}" cy="${p[0][1]}" r="${r}" ${at}/>`; }
    if (s.t === "angle") { let h = p.slice(1).map((q, i) => seg(p[i], q)).join("") + p.map((q) => `<circle cx="${q[0]}" cy="${q[1]}" r="${5 * k}" fill="${s.c}" stroke="none"/>`).join(""); if (p[2]) { const a = Math.atan2(p[0][1] - p[1][1], p[0][0] - p[1][0]), b = Math.atan2(p[2][1] - p[1][1], p[2][0] - p[1][0]); let g = Math.abs(a - b) * 180 / Math.PI; if (g > 180) g = 360 - g; h += `<text x="${p[1][0] + 16 * k}" y="${p[1][1] - 14 * k}" font-size="${26 * k}" fill="${s.c}" stroke="#04100d" stroke-width="${5 * k}" paint-order="stroke">${Math.round(g)}°</text>`; } return h; }
    if (!p[1]) return ""; if (s.t === "line") return seg(p[0], p[1]);
    const a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), t = (d) => [p[1][0] - 20 * k * Math.cos(a + d), p[1][1] - 20 * k * Math.sin(a + d)]; return seg(p[0], p[1]) + `<path d="M${t(.5)} L${p[1]} L${t(-.5)}" ${at}/>`;
  };
  const wire = (f) => { // the wireframe on this frame, or one filled in between two full ones
    if (D.wf[f]) return { p: D.wf[f], own: true }; const k = Object.keys(D.wf).map(Number).filter((x) => D.wf[x].length === J.length).sort((a, b) => a - b), b = k.find((x) => x > f), a = k.filter((x) => x < f).pop(); if (a == null || b == null) return null;
    const m = (f - a) / (b - a); return { p: D.wf[a].map(([x, y], i) => [x + (D.wf[b][i][0] - x) * m, y + (D.wf[b][i][1] - y) * m]) };
  };
  const bones = (w) => { const p = w.p.map(([x, y]) => [x * W(), y * H()]), k = u(); return BONES.filter(([a, b]) => p[a] && p[b]).map(([a, b]) => `<path d="M${p[a]} L${p[b]}" stroke="#7fe3c4" stroke-width="${5 * k}"/>`).join("") + p.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${7 * k}" fill="#fff" stroke="#04100d" stroke-width="${1.5 * k}" data-j="${i}"/>`).join(""); };
  let seen = -1; const over = (force) => { const f = frame(); if (!force && f === seen) return; seen = f; svg.setAttribute("viewBox", `0 0 ${W()} ${H()}`); const w = wire(f); svg.innerHTML = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${w ? bones(w) : ""}${(D.ann[f] || []).map(shape).join("")}${live ? shape(live) : ""}</g>`; if (mode === "wire") joints(); };
  const at = (e) => { const r = svg.getBoundingClientRect(), k = Math.min(r.width / W(), r.height / H()), x = (e.clientX - r.left - (r.width - W() * k) / 2) / k / W(), y = (e.clientY - r.top - (r.height - H() * k) / 2) / k / H(); return [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))].map((n) => +n.toFixed(4)); };
  const near = (q, p) => { let b = -1, m = 20 * u(); p.forEach(([x, y], i) => { const d = Math.hypot((x - q[0]) * W(), (y - q[1]) * H()); if (d < m) { m = d; b = i; } }); return b; };
  svg.addEventListener("pointerdown", (e) => {
    if (e.button || !v.duration) return; if (mode === "drops") return play(); if (!v.paused) return v.pause(); e.preventDefault(); const f = frame(), q = at(e);
    if (mode === "wire") { const w = wire(f); let i = w ? near(q, w.p) : -1; if (i < 0 && w && w.p.length >= J.length) return; snap(); if (w && !w.own) D.wf[f] = w.p.map((p) => p.slice()); const p = D.wf[f] || (D.wf[f] = []); if (i < 0) { i = p.length; p.push(q); } grab = [f, i]; svg.setPointerCapture(e.pointerId); save(); draw(); return; }
    if (tool === "angle") { if (!live || live.f !== f) live = { t: tool, c: color, p: [], f }; live.p.push(q); if (live.p.length === 3) { snap(); (D.ann[f] = D.ann[f] || []).push({ t: "angle", c: live.c, p: live.p }); live = null; save(); } return draw(); }
    live = { t: tool, c: color, p: [q], f }; svg.setPointerCapture(e.pointerId); over(true);
  });
  svg.addEventListener("pointermove", (e) => { if (grab) { D.wf[grab[0]][grab[1]] = at(e); return over(true); } if (!live || live.t === "angle") return; const q = at(e); live.t === "pen" ? live.p.push(q) : live.p[1] = q; over(true); });
  const up = () => { if (grab) { grab = null; save(); return draw(); } if (!live || live.t === "angle") return; const s = live, p = s.p; live = null; if (p[1] && Math.hypot((p[p.length - 1][0] - p[0][0]) * W(), (p[p.length - 1][1] - p[0][1]) * H()) > 6 * u() || p.length > 6) { snap(); (D.ann[s.f] = D.ann[s.f] || []).push({ t: s.t, c: s.c, p }); save(); } draw(); };
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  const joints = () => { const w = wire(frame()), n = w ? w.p.length : 0; $(".jl").innerHTML = J.map((j, i) => `<li class="${i < n ? "ok" : i === n ? "nx1" : ""}">${j}</li>`).join(""); say(n < J.length ? `<b>${J[n]}</b>Tap it on the video.` : w.own ? "<b>Done</b>Drag a joint to move it, or go to another frame." : "<b>Filled In</b>Drag a joint to fix this frame."); $("#mucopy").disabled = !!D.wf[frame()] || !prior(); $("#muwipe").disabled = !D.wf[frame()]; };
  const prior = () => { const f = frame(); return Object.keys(D.wf).map(Number).filter((x) => x < f && D.wf[x].length === J.length).sort((a, b) => b - a)[0]; };

  /* ---------- workload ---------- */
  const day = (d) => new Date(d + "T12:00:00"), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const log = () => {
    const L = read(LOG, []).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0), S = L.slice(-14), top = Math.max(10, ...S.map((x) => x.drops)), now = new Date(), wk = (n) => { const e = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * n)), s = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (n + 1))); return L.filter((x) => x.date > s && x.date <= e).reduce((a, x) => a + x.drops, 0); };
    $(".ch2").innerHTML = S.length ? S.map((x) => `<div class="br2"><b>${x.drops}</b><i style="height:${(x.drops / top * 100).toFixed(1)}%"></i><span>${day(x.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></div>`).join("") : `<p>Your sessions show here.</p>`;
    $(".wk").innerHTML = `<div><dt>Last 7 Days</dt><dd>${wk(0)}</dd></div><div><dt>7 Days Before</dt><dd>${wk(1)}</dd></div>`;
    $(".ll").innerHTML = L.slice().reverse().map((x) => `<li><span>${day(x.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span><b>${x.drops}</b><em>${num(x.drops / x.min, 1)} per minute</em><button type="button" class="rx" data-k="${x.k}" aria-label="Remove this session">×</button></li>`).join("");
    $("#musave").disabled = !L.length;
  };
  $(".lg").onsubmit = (e) => { e.preventDefault(); const f = e.target, n = +f.drops.value, m = +f.min.value; if (!f.date.value || !(n >= 0) || !(m > 0)) return; const L = read(LOG, []); L.push({ k: Date.now(), date: f.date.value, drops: Math.round(n), min: m }); write(LOG, L); log(); };
  $(".ll").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; write(LOG, read(LOG, []).filter((x) => String(x.k) !== b.dataset.k)); log(); };
  const fill = () => { const f = $(".lg"), h = hits(); f.date.value = f.date.value || iso(new Date()); f.drops.value = h.length; f.min.value = +(Math.max(1, b0() - a0() + 1) / fps / 60).toFixed(2); };

  /* ---------- the page ---------- */
  const draw = () => {
    const n = next(), L = last(), x = (f) => (f / L * 100).toFixed(2) + "%", h = hits(), f = frame();
    $$(".mk button").forEach((b, i) => b.classList.toggle("nx1", i === n));
    if (mode === "drops") say(`<b>${M[n][1]}</b>${M[n][2]}`); else if (mode === "draw") say(SAY[tool]);
    $(".tk").innerHTML = (D.trim.some((q) => q != null) ? `<i class="out" style="left:0;width:${x(a0())}"></i><i class="out" style="left:${x(b0())};right:0"></i>` : "") + (mode === "drops" ? D.drops.map((d) => { const a = M.map(([k]) => d[k]).filter((q) => q != null); return `<i class="sp" style="left:${x(a[0])};width:${((a[a.length - 1] - a[0]) / L * 100).toFixed(2)}%"></i>` + M.map(([k]) => d[k] == null ? "" : `<i class="m ${k}" style="left:${x(d[k])}"></i>`).join(""); }).join("") : Object.keys(mode === "draw" ? D.ann : D.wf).map((q) => `<i class="m e" style="left:${x(q)}"></i>`).join(""));
    const mins = Math.max(1, b0() - a0() + 1) / fps / 60, gap = h.length > 1 ? (h[h.length - 1].c - h[0].c) / fps / (h.length - 1) : null;
    $(".num").textContent = h.length; $(".ty").innerHTML = TYPES.map((t, i) => `<li><b>${h.filter((d) => d.t === i).length}</b>${t}</li>`).join("");
    $(".pm").innerHTML = `<div><dt>Drops per Minute</dt><dd>${h.length ? num(h.length / mins, 1) : "–"}</dd></div><div><dt>Seconds Between</dt><dd>${gap == null ? "–" : gap.toFixed(1)}</dd></div>`;
    $(".dl").innerHTML = D.drops.map((d, i) => `<li class="${inTrim(d) ? "" : "off"}"><div><button type="button" class="jp" data-i="${i}"><b>${i + 1}</b>${clock((d.c ?? d.s) / fps)}</button><button type="button" class="tp" data-i="${i}" title="Change type">${TYPES[d.t]}</button><button type="button" class="rx" data-i="${i}" aria-label="Remove drop ${i + 1}">×</button></div><dl><div><dt>Drop Time</dt><dd>${sec(d, "s", "c")}</dd></div><div><dt>Time Down</dt><dd>${sec(d, "c", "r")}</dd></div><div><dt>Recovery</dt><dd>${sec(d, "r", "e")}</dd></div></dl></li>`).join("");
    $(".al").innerHTML = Object.keys(D.ann).map(Number).sort((a, b) => a - b).map((q) => `<li><button type="button" class="jp" data-f="${q}">${clock(q / fps)}</button><span>${D.ann[q].length} ${D.ann[q].length === 1 ? "mark" : "marks"}</span><button type="button" class="rx" data-f="${q}" aria-label="Clear this frame">×</button></li>`).join("");
    $("#muin").setAttribute("aria-pressed", D.trim[0] != null); $("#muout").setAttribute("aria-pressed", D.trim[1] != null); $("#muundo").disabled = !undo.length; if (mode !== "load") $("#musave").disabled = mode === "drops" ? !D.drops.length : !(D.ann[f] || wire(f));
    over(true); time();
  };
  const time = () => { if (!v.duration) return; const f = frame(); $(".hd").style.left = f / last() * 100 + "%"; $(".tm2").textContent = clock(f / fps); $(".fr").textContent = "Frame " + f; $(".ln").setAttribute("aria-valuenow", f); $(".ln").setAttribute("aria-valuemax", last()); if (live && live.f !== f) live = null; over(); if (mode === "draw" || mode === "wire") $("#musave").disabled = !(D.ann[f] || wire(f)); };
  const tick = () => { if (!probing && !v.paused && D.trim[1] != null && frame() >= b0()) v.currentTime = (a0() + .5) / fps; time(); if (!v.paused) requestAnimationFrame(tick); };
  const go = (m) => { mode = m; live = null; root.dataset.mode = side.dataset.mode = m; $$(".md button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === m)); if (m === "load") { v.pause(); fill(); log(); } else draw(); if (m === "load") $("#muundo").disabled = true; };

  // the frame rate, measured from the first few frames (30 when the browser can't tell)
  const probe = () => new Promise((done) => { if (!v.requestVideoFrameCallback) return done(30); const t = []; let over = false; const end = () => { if (over) return; over = true; v.pause(); const g = t.slice(1).map((x, i) => x - t[i]).filter((x) => x > .002).sort((a, b) => a - b), q = g.length ? 1 / g[Math.floor(g.length / 3)] : 30; done(FPS.reduce((a, b) => Math.abs(b - q) < Math.abs(a - q) ? b : a)); }; const cb = (_, m) => { t.push(m.mediaTime); t.length > 14 ? end() : v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); v.playbackRate = .5; v.play().catch(end); setTimeout(end, 2500); });
  const load = (o) => {
    root.classList.remove("bad"); v.pause(); name = o.name; id = o.id || o.name; fps = o.fps || 30; want = sent = null; undo = []; live = null; D = Object.assign(empty(), read(KEY, {})[id]); $(".nm2").textContent = name; $(".own").hidden = !o.file;
    v.onloadeddata = async () => { v.onloadeddata = null; const mine = id; if (!o.fps) { probing = true; fps = await probe(); probing = false; if (mine !== id) return; } v.playbackRate = rate; seek(a0()); go(mode); };
    v.src = o.src; v.load(); go(mode);
  };
  const file = (f) => { if (!f || probing) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); if (mode === "load") mode = "drops"; load({ src: url, name: f.name, id: f.name + "|" + f.size, file: true }); };
  v.onerror = () => { if (v.getAttribute("src")) root.classList.add("bad"); };
  v.onplay = () => { $(".pp").classList.add("on"); tick(); }; v.onpause = () => { $(".pp").classList.remove("on"); time(); }; v.onseeked = () => { if (want != null && want !== sent) return send(); want = sent = null; time(); }; v.ontimeupdate = time;
  const play = () => { if (probing) return; v.playbackRate = rate; if (!v.paused) return v.pause(); want = null; if (frame() >= b0()) v.currentTime = (a0() + .5) / fps; v.play().catch(() => { }); }, step = (n) => seek(frame() + n);

  $(".md").onclick = (e) => { const b = e.target.closest("button"); if (b) go(b.dataset.m); };
  $(".mk").innerHTML = M.map(([k, n], i) => `<button type="button" data-i="${i}" class="${k}"><i></i>${n}<kbd>${i + 1}</kbd></button>`).join("");
  $(".mk").onclick = (e) => { const b = e.target.closest("button"); if (b) mark(+b.dataset.i); };
  $(".dt").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.t) { tool = b.dataset.t; live = null; $$(".dt [data-t]").forEach((x) => x.setAttribute("aria-pressed", x === b)); } else { color = b.dataset.c; $$(".dt .c").forEach((x) => x.setAttribute("aria-checked", x === b)); } draw(); };
  $("#mucopy").onclick = () => { const a = prior(); if (a == null) return; snap(); D.wf[frame()] = D.wf[a].map((p) => p.slice()); save(); draw(); }; $("#muwipe").onclick = () => { if (!D.wf[frame()]) return; snap(); delete D.wf[frame()]; save(); draw(); };
  $(".pp").onclick = play; $(".b1").onclick = () => step(-1); $(".f1").onclick = () => step(1);
  $(".rt").innerHTML = RATES.map((r) => `<button type="button" data-r="${r}" aria-pressed="${r === rate}">${{ 1: "1x", .5: "½x", .25: "¼x" }[r]}</button>`).join("");
  $(".rt").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; rate = +b.dataset.r; v.playbackRate = rate; $$(".rt button").forEach((x) => x.setAttribute("aria-pressed", x === b)); };
  const trim = (i) => { const f = frame(), o = D.trim[1 - i]; if (D.trim[i] == null && o != null && (i ? f <= o : f >= o)) return no(); snap(); D.trim[i] = D.trim[i] != null ? null : f; save(); draw(); }; $("#muin").onclick = () => trim(0); $("#muout").onclick = () => trim(1);
  const ln = $(".ln"), to = (e) => { const r = ln.getBoundingClientRect(); seek(Math.round((e.clientX - r.left) / r.width * last())); }; let drag = false;
  ln.onpointerdown = (e) => { drag = true; ln.setPointerCapture(e.pointerId); to(e); }; ln.onpointermove = (e) => { if (drag) to(e); }; ln.onpointerup = ln.onpointercancel = () => { drag = false; };
  $(".dl").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = D.drops[+b.dataset.i]; if (b.className === "jp") return seek(d.c ?? d.s); snap(); if (b.className === "tp") d.t = (d.t + 1) % TYPES.length; else D.drops.splice(+b.dataset.i, 1); save(); draw(); };
  $(".al").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.className === "jp") return seek(+b.dataset.f); snap(); delete D.ann[b.dataset.f]; save(); draw(); };
  const back = () => { if (live) { live = null; return draw(); } if (!undo.length || mode === "load") return; D = JSON.parse(undo.pop()); save(); draw(); }; $("#muundo").onclick = back;
  $("#mufile").onchange = (e) => { file(e.target.files[0]); e.target.value = ""; }; $("#muclip").onclick = () => load(clip);
  root.addEventListener("dragover", (e) => { e.preventDefault(); root.classList.add("over"); }); root.addEventListener("dragleave", () => root.classList.remove("over")); root.addEventListener("drop", (e) => { e.preventDefault(); root.classList.remove("over"); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("video")); if (f) file(f); });
  const give = (blob, n) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, slug = () => name.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-").toLowerCase(), csv = (r) => new Blob(["\ufeff" + r.map((x) => x.join(",")).join("\r\n")], { type: "text/csv" });
  $("#musave").onclick = async () => {
    if (mode === "load") return give(csv([["Date", "Drops", "Minutes", "Drops per minute"], ...read(LOG, []).sort((a, b) => a.date < b.date ? -1 : 1).map((x) => [x.date, x.drops, x.min, (x.drops / x.min).toFixed(2)])]), "goalie-workload.csv");
    if (mode === "drops") { const q = (s) => `"${String(s).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`, t = (f) => f == null ? "" : (f / fps).toFixed(3), c = (x) => x === "–" ? "" : x; return give(csv([["Video", "Drop", "Type", "Start (s)", "Contact (s)", "Recovery start (s)", "Set (s)", "Drop time (s)", "Time down (s)", "Recovery (s)", "Frames per second", "Definition"], ...D.drops.map((d, i) => [q(name), i + 1, TYPES[d.t], t(d.s), t(d.c), t(d.r), t(d.e), c(sec(d, "s", "c")), c(sec(d, "c", "r")), c(sec(d, "r", "e")), fps, "GRP drop definition v1"])]), slug() + "-drops.csv"); }
    v.pause(); const c = document.createElement("canvas"); c.width = W(); c.height = H(); const g = c.getContext("2d"); g.drawImage(v, 0, 0); const i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W()}" height="${H()}" viewBox="0 0 ${W()} ${H()}"><style>text{font-family:sans-serif;font-weight:700}</style>${svg.innerHTML}</svg>`); await i.decode(); g.drawImage(i, 0, 0); c.toBlob((b) => give(b, `${slug()}-frame-${frame()}.png`), "image/png");
  };
  addEventListener("keydown", (e) => {
    if (root.hidden || mode === "load" || e.altKey || e.target.closest("input, textarea, .dn, .topbar")) return;
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); back(); } return; }
    const i = ["1", "2", "3", "4"].indexOf(e.key); if (i >= 0 && mode === "drops") return mark(i);
    if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); play(); } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); step((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1)); }
  });
  let ready = false; const show = () => { if (root.hidden) return v.pause(); if (!ready) { ready = true; fetch(clip.src).then((r) => r.ok ? r.blob() : Promise.reject()).then((b) => { clip.src = URL.createObjectURL(b); }).catch(() => { }).then(() => { if (!id) load(clip); }); } }; // held in memory so every frame can be reached, even from a server without range requests
  new MutationObserver(show).observe(root, { attributes: true, attributeFilter: ["hidden"] }); show();
})();
