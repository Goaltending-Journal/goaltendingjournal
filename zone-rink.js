/* The NHL Goalie Zone's pictures (zone.js feeds them; Goldy, 2026-12-30: "The Feed", with a camera button to "Overhead").
   The arena is rendered in Blender (nhl/img: base picture, the two clubs' lights in white, the goal lights in red) and dressed here:
   ZONE_ARENA.dress(canvas, camera, { a, b, home }) paints the lights in the clubs' colors and the ice in the home club's.
   ZONE_ARENA.frame(canvas, skin, x, y, w, h, size, A, B) draws a frame skin around a box, club A's color on the left, club B's on the right;
   with a third color C, one club's own frame: A all round and C at the middle.
   ZONE_ARENA.ice(canvas, camera, { calm }) puts the shots on the ice. It returns show(shots, fresh, cut, tones(away, home)) for the game now, each shot in the color of the club that took it, again(shot) to fly one in
   once more, hold(shot) to keep one marked, near(x, y) for the shot under a point, spot(shot) for where it stands, and draw().
   A canvas that isn't on the page (a shared picture, zone-share.js) carries its size as canvas.size = [w, h].
   Cameras: feed (the TV camera), over (straight down on one end), tile (small, on the wall) and plan (the whole sheet from straight above, on the wall).
   A shot is { key, home: 1 if the home goalie faced it, x, y in feet from center ice, xg: 0 to 1, goal }. The away goalie guards the left end. */
window.ZONE_ARENA = (() => {
  // the sheet, in feet from center ice: half length, half width, corner radius, goal line, top of the boards, center circle. NHL Rules 1.2 to 1.9.
  // SHL: 60 x 30 m, corners 8.5 m, goal line 4 m out, boards 110 cm, circle 4.5 m (Svenska Ishockeyförbundet, Regelbok Anläggningar 2026/2027).
  // Each rink has its own renders: the SHL's pictures are nhl/img/shl-*.webp
  const SHEETS = { nhl: { L: 100, W: 42.5, R: 28, goal: 89, top: 3.5, mid: 15, pre: "" }, shl: { L: 98.425, W: 49.213, R: 27.887, goal: 85.302, top: 3.609, mid: 14.764, pre: "shl-" } };
  const LEAGUE = (window.ZONE_LEAGUE || {}).key, S = SHEETS[LEAGUE] || SHEETS.nhl, CX = S.L - S.R, CY = S.W - S.R;
  const HERE = new URL("nhl/img/", document.currentScript.src), kept = {};
  // these files are asked for by name parts (cam + "-base", cam + "-a"), so a search for "feed-base.webp" finds nothing: they are all in use
  const img = (n) => kept[n] || (kept[n] = new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => { delete kept[n]; r(null); }; i.src = new URL((/^(feed|over|tile)-/.test(n) ? S.pre : "") + n + ".webp", HERE); }));
  // where each Blender camera stands: clip = m · (x, y, z, 1)
  const CAM = {
    feed: [[3.66795707, 0, 0, 0], [0, 3.04116368, 5.76821661, -84.52430725], [0, 0.88458556, -0.46637803, 436.41378784]],
    over: S === SHEETS.shl ? [[0, 2.01754379, 0, 0], [-1.61403513, 0, 0, 107.01054382], [0, 0, -1, 105.5]] : [[0, 2.01754379, 0, 0], [-1.61403513, 0, 0, 93.61403656], [0, 0, -1, 92]],   // it stands higher over the wider SHL sheet
    tile: [[3.03259516, 0, 0, 0], [0, 3.43376231, 4.18751431, .00016526], [0, .77326775, -.63407964, 323.30328369]],
  };
  const PL = S.L + 3, PH = S.W + 3.5;   // the plan shows 3 ft past each end and 3.5 ft past each side
  const eye = (cam) => { if (cam === "plan") return (x, y, z, w, h) => [(x / PL + 1) / 2 * w, (1 - y / PH) / 2 * h, .003]; const [X, Y, D] = CAM[cam], dot = (m, x, y, z) => m[0] * x + m[1] * y + m[2] * z + m[3]; return (x, y, z, w, h) => { const d = dot(D, x, y, z); return [(dot(X, x, y, z) / d + 1) / 2 * w, (1 - dot(Y, x, y, z) / d) / 2 * h, 1 / d]; }; };
  const hex = (k) => (k.length < 5 ? "#" + [...k.slice(1)].map((x) => x + x).join("") : k);
  const round = (cx, cy, r, a = 0, b = Math.PI * 2, n = 48) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a + (b - a) * i / n), cy + r * Math.sin(a + (b - a) * i / n)]);
  // the two clubs' colors for their shots, as light on dark ice: dark colors are lifted, and when the two look alike the away club takes its second color, or white
  const tones = ([a1, a2], [b1, b2]) => {
    const rgb = (k) => [1, 3, 5].map((i) => parseInt(hex(k).slice(i, i + 2), 16)), lum = (v) => v[0] * .3 + v[1] * .59 + v[2] * .11, lift = (k) => { let v = rgb(k); for (let i = 0; i < 12 && lum(v) < 140; i++) v = v.map((x) => x + (255 - x) * .1); return v.map(Math.round); };
    const apart = (p, q) => { const m = (p[0] + q[0]) / 2; return Math.sqrt((2 + m / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - m) / 256) * (p[2] - q[2]) ** 2); }, B = lift(b1), A = [a1, a2, "#ffffff", "#ffd23f"].map(lift).find((k) => apart(k, B) > 150); return [A, B].map((v) => v.join());
  };
  if (S.pre) document.querySelectorAll(".art img").forEach((i) => { i.src = i.src.replace(/(feed|over)-goal/, S.pre + "$1-goal"); });   // the goal lamps stand in the page itself
  const Q = Math.PI / 2, wall = (o) => [...round(CX, CY, S.R + o, 0, Q, 16), ...round(-CX, CY, S.R + o, Q, 2 * Q, 16), ...round(-CX, -CY, S.R + o, 2 * Q, 3 * Q, 16), ...round(CX, -CY, S.R + o, 3 * Q, 4 * Q, 16)];

  // the whole sheet from straight above: the overhead picture of one end, turned both ways, with each club's light on its goalie's end
  async function plan(cv, id, { a, b, home }) {
    const ends = ["a", "b"].map((k) => { const e = document.createElement("canvas"); return dress(e, "over", { a: "", b: k === "a" ? a : b, home }).then(() => e); }), [L, R] = await Promise.all(ends); if (cv.id_ !== id) return; if (!L.id_ || !R.id_) { cv.id_ = ""; return; }
    const k = 5, w = cv.width = Math.round(PL * 2 * k), h = cv.height = Math.round(PH * 2 * k), c = cv.getContext("2d"), [long, tall] = S === SHEETS.shl ? [131.66 * k, 104.58 * k] : [115 * k, 91.2 * k];
    [[L, 1], [R, -1]].forEach(([e, s]) => { c.setTransform(1, 0, 0, 1, w / 2, h / 2); c.rotate(s * Math.PI / 2); c.drawImage(e, -tall / 2, 0, tall, long); }); c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // the dasher boards along the far side of the Scout view: 12 ft panels, the size rinks sell. Each entry is [words, paper, ink, a mark to stand before them], and the list repeats around the boards;
  // an entry can carry a picture instead: { src: "nhl/img/x.webp" }, drawn 5 times as wide as it is tall. No render is needed to change one
  const BOARDS = [["GOALIEZONE.TV", "#f4f7f7", "#0a1216"], ["GRP", "#0f4a4a", "#ffe09a", "nhl/img/grp-mark.svg"]], LONG = 12;
  async function sign(e) {
    const o = document.createElement("canvas"), x = o.getContext("2d"); o.width = 600; o.height = 120; if (e.src) { const i = new Image(); i.src = new URL("../../" + e.src, HERE); await i.decode().catch(() => {}); if (i.naturalWidth) x.drawImage(i, 0, 0, 600, 120); return o; }
    const [t, paper, ink, mark] = e, i = new Image(); if (mark) { i.src = new URL("../../" + mark, HERE); await i.decode().catch(() => {}); } const m = i.naturalWidth ? 124 : 0; x.fillStyle = paper; x.fillRect(0, 0, 600, 120); x.fillStyle = ink; x.textBaseline = "middle"; x.font = "700 104px Zone, sans-serif";
    x.font = `700 ${104 * Math.min(1, (560 - m) / x.measureText(t).width)}px Zone, sans-serif`; const a = (600 - m - x.measureText(t).width) / 2; if (m) x.drawImage(i, a, 8, 104, 104); x.fillText(t, a + m, 66); return o;
  }
  async function dashers(c, P, w, h) {
    await document.fonts.load("700 60px Zone").catch(() => {}); const art = await Promise.all(ZONE_ARENA.boards.map(sign)), R = S.R, far = (s) => { const d = Math.abs(s) - CX, a = Math.max(0, d) / R, x = d < 0 ? s : Math.sign(s) * (CX + R * Math.sin(a)); return [x, d < 0 ? S.W : CY + R * Math.cos(a)]; };
    return () => { for (let i = -8; i < 8; i++) { const e = art[(i + 800) % art.length], n = Math.abs(i + .5) * LONG + 6 > CX ? 12 : 1; for (let j = 0; j < n; j++) {   // a slice at a time where the boards curve
      const s = (i + j / n) * LONG + (j ? 0 : .07), t = (i + (j + 1) / n) * LONG - (j === n - 1 ? .07 : 0), [a, b] = P(...far(s), 3.1, w, h), [u, v] = P(...far(t), 3.1, w, h), [p, q] = P(...far(s), .9, w, h), k = 600 / n;
      c.setTransform((u - a) / k, (v - b) / k, (p - a) / 120, (q - b) / 120, a, b); c.drawImage(e, j * k, 0, k, 120, 0, 0, k + (j < n - 1 ? k * .04 : 0), 120); } } c.setTransform(1, 0, 0, 1, 0, 0); };
  }

  async function dress(cv, cam, { a, b, home: [H1, H2] }) {
    const id = [cam, a, b, H1, H2].join(); if (cv.id_ === id) return; cv.id_ = id; if (cam === "plan") return plan(cv, id, { a, b, home: [H1, H2] });
    const base = await img(cam + "-base"), lights = await Promise.all([["a", a], ["b", b]].filter(([k]) => cam !== "over" || k === "b").map(async ([k, f]) => [await img(`${cam}-${k}`), hex(f)]));
    const ads = base && cam === "feed" ? await dashers(cv.getContext("2d"), eye(cam), base.width, base.height) : null; if (!base || cv.id_ !== id) { if (!base) cv.id_ = ""; return; }
    const w = cv.width = base.width, h = cv.height = base.height, c = cv.getContext("2d"), P = eye(cam); c.drawImage(base, 0, 0);
    if (ads) { c.globalCompositeOperation = "multiply"; ads(); c.globalCompositeOperation = "source-over"; c.globalAlpha = .4; ads(); c.globalAlpha = 1; }
    // the home club's paint: center ice in its two colors and its stripe along the foot of the boards. The lines and creases stay as the NHL paints them
    const path = (p, z = 0) => { c.beginPath(); p.forEach(([x, y], i) => { const [u, v] = P(x, y, z, w, h); i ? c.lineTo(u, v) : c.moveTo(u, v); }); c.closePath(); };
    const band = (r0, r1, k, o) => { path(round(0, 0, r1)); if (r0) round(0, 0, r0).reverse().forEach(([x, y], i) => { const [u, v] = P(x, y, 0, w, h); i ? c.lineTo(u, v) : c.moveTo(u, v); }); c.globalAlpha = o; c.fillStyle = k; c.fill(); };
    c.globalCompositeOperation = "screen"; band(0, S.mid - .3, hex(H1), .62); band(11.6, 12.8, hex(H2), .7); band(6.2, 6.7, hex(H2), .7); c.globalCompositeOperation = "source-over";
    const cap = [...round(CX, -CY, S.R, -.27, 0, 6), ...round(CX, CY, S.R, 0, Q, 16), ...round(-CX, CY, S.R, Q, 2 * Q, 16), ...round(-CX, -CY, S.R, 2 * Q, 2 * Q + .27, 6)];
    c.strokeStyle = hex(H1); if (cam === "feed") { c.globalAlpha = .6; c.lineWidth = w / 1100; c.beginPath(); cap.forEach(([x, y], i) => { const [u, v] = P(x, y, S.top, w, h); i ? c.lineTo(u, v) : c.moveTo(u, v); }); }   // Scout: a hairline along the cap of the boards
    else { c.globalAlpha = .95; c.lineWidth = w / (cam === "over" ? 190 : 230); path(wall(.2), .3); } c.stroke(); c.globalAlpha = 1;
    for (const [l, k] of lights) {
      if (!l) continue; const o = document.createElement("canvas"); o.width = w; o.height = h; const x = o.getContext("2d"); x.drawImage(l, 0, 0); x.globalCompositeOperation = "multiply"; if (cam === "feed" && k === hex(a)) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(.3, hex(H1)); g.addColorStop(.42, k); x.fillStyle = g; } else x.fillStyle = k; x.fillRect(0, 0, w, h);   // the building is all the home club's; the away club's light falls only on its goalie's end
      if (cam === "tile") { x.globalCompositeOperation = "destination-in"; x.drawImage(l, 0, 0); } c.globalCompositeOperation = "screen"; c.drawImage(o, 0, 0);
    }
    c.globalCompositeOperation = "source-over";
  }

  // the corners and the middle piece of a frame keep their shape; only the plain runs between them stretch. Cuts are in the art's own pixels
  const CUT = { signal: [[0, 392, 398, 736, 742, 1134], [0, 560, 566, 880, 886, 1068]], other: [[0, 300, 306, 828, 834, 1134], [0, 540, 546, 800, 806, 1068]] };
  async function frame(cv, skin, x, y, w, h, s, A, B, C) {
    const [cw, ch] = cv.size || [cv.clientWidth, cv.clientHeight], id = cv.id_ = [skin, x, y, w, h, s, A, B, C, cw, ch].join(), metal = await img(skin + "-m"), light = await img(skin + "-l"), side = skin === "deck" ? await Promise.all(["m", "l"].map((q) => img("deck-side-" + q))) : []; if (!metal || !light || cv.id_ !== id || !cw) return;
    const [xs, ys] = CUT[skin] || CUT.other, R = cv.size ? 1 : Math.min(2, (window.devicePixelRatio || 1) * 1.25), k = 1.5, c = cv.getContext("2d"); cv.width = cw * R; cv.height = ch * R;
    const tw = w + 92 * s, th = h + 168 * s, fix = [xs[1] * s, (xs[3] - xs[2]) * s, (xs[5] - xs[4]) * s], gap = (tw - fix[0] - fix[1] - fix[2]) / 2, foot = (ys[5] - ys[4]) * s, room = th - ys[1] * s - foot;
    const X = [0, fix[0], fix[0] + gap, fix[0] + gap + fix[1], tw - fix[2], tw], Y = [0, ys[1] * s, ys[1] * s + room * .02, ys[1] * s + room * .98, th - foot, th]; if (room < 0) Y[1] = Y[2] = Y[3] = Y[4] = th - foot;
    const put = (im, t) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const end = room < 0 && !j ? (th - foot) / s : ys[j + 1]; if (X[i + 1] > X[i] && Y[j + 1] > Y[j]) t.drawImage(im, xs[i] * k, ys[j] * k, (xs[i + 1] - xs[i]) * k, (end - ys[j]) * k, (x - 46 * s + X[i]) * R, (y - 112 * s + Y[j]) * R, (X[i + 1] - X[i]) * R + .6, (Y[j + 1] - Y[j]) * R + .6); } };
    // the lights on the two sides sit at the middle of the frame, whatever its height
    const flank = (im, t) => { if (!im) return; const a = im.width / k * s * R, b = im.height / k * s * R, u = (x - 26 * s) * R, v = (y + h / 2) * R - b / 2; t.drawImage(im, u, v, a, b); t.save(); t.translate((2 * x + w) * R, 0); t.scale(-1, 1); t.drawImage(im, u, v, a, b); t.restore(); };
    put(metal, c); flank(side[0], c); const o = document.createElement("canvas"); o.width = cv.width; o.height = cv.height; const z = o.getContext("2d"), g = z.createLinearGradient(x * R, 0, (x + w) * R, 0); put(light, z); flank(side[1], z); z.globalCompositeOperation = "source-in";
    (C ? [[0, A], [.4, A], [.47, C], [.53, C], [.6, A], [1, A]] : [[0, A], [.42, A], [.58, B], [1, B]]).forEach(([p, f]) => g.addColorStop(p, f)); z.fillStyle = g; z.fillRect(0, 0, o.width, o.height);
    c.globalCompositeOperation = "lighter"; if (cv.id === "znFrame") c.globalAlpha = .5; for (const f of [9, 9, 2, 0]) { c.filter = f ? `blur(${f}px)` : "none"; c.drawImage(o, 0, 0); }
  }

  function ice(cv, cam, { calm }) {
    const c = cv.getContext("2d"), eyed = eye(cam), over = cam === "over", mini = cam === "tile" || cam === "plan", flat = cam === "plan"; let w = 0, h = 0, now = null, fly = [], raf = 0, held = null, over_ = null, tint = ["95,240,200", "95,240,200"];
    const P = (x, y, z = 0) => eyed(x, y, z, w, h), at = (s) => (over || s.home ? [s.x, s.y] : [-s.x, -s.y]), end = (s) => (over || s.home ? S.goal : -S.goal), rgb = (s) => tint[s.home ? 0 : 1], tall = (s) => (over ? .8 + s.xg * 9 : 2 + s.xg * 26);
    const ring = (x, y, r) => { c.beginPath(); round(x, y, r, 0, 6.2832, 32).forEach((p, i) => { const [u, v] = P(...p); i ? c.lineTo(u, v) : c.moveTo(u, v); }); };
    // a mark on the ice and a column of light, taller the likelier the shot was to score
    function shot(s, a, k = 1) {
      const [X, Y] = at(s), r = (flat ? 1.7 : mini ? 2.6 : over ? 1.1 : 1.5) + s.xg * (over ? 3.4 : 2.6), [x0, y0] = P(X, Y), [x1, y1] = P(X, Y, tall(s) * k), C = rgb(s); ring(X, Y, s.goal ? r * 1.15 : r); c.fillStyle = `rgba(${C},${s.goal ? 1 : a * (mini ? .9 : .5)})`; c.fill();
      if (s.goal) { c.strokeStyle = "#fff"; c.lineWidth = Math.max(1.4, w / (over ? 230 : mini ? 260 : 560)); c.stroke(); } if (mini) return;   // a goal is solid with a white ring
      if (!s.goal) { c.strokeStyle = `rgba(${C},${a})`; c.lineWidth = Math.max(1, w / (over ? 300 : 760)); c.stroke(); } ring(X, Y, r * .32); c.fillStyle = s.goal ? "#fff" : `rgba(${C},${a})`; c.fill();
      const g = c.createLinearGradient(0, y0, 0, y1 - .1); g.addColorStop(0, `rgba(${C},${a})`); g.addColorStop(1, `rgba(${C},0)`); c.strokeStyle = g; c.lineWidth = Math.max(1.6, w / (over ? 230 : s.goal ? 300 : 420)); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    // the picked shot: its own circle and ring, lit up, and its chance to score
    function lock(s, a) {
      const [X, Y] = at(s), r = ((over ? 1.1 : 1.5) + s.xg * (over ? 3.4 : 2.6)) * 1.15, C = rgb(s).split(",").map((v) => Math.round(+v + (255 - v) * .5)).join();
      ring(X, Y, r); c.fillStyle = `rgba(${C},${a * .75})`; c.fill(); c.strokeStyle = `rgba(${s.goal ? "255,255,255" : C},${a})`; c.lineWidth = Math.max(1.6, w / (over ? 230 : 620)); c.stroke(); ring(X, Y, r * .32); c.fillStyle = `rgba(255,255,255,${a})`; c.fill();
      let [u, v] = over ? P(X - r - .9, Y) : P(X, Y, 3 + s.xg * 26); if (over && v < h * .17) v = P(X + r + .9, Y)[1] + Math.max(15, w / 26) + 14;   // under the sight when the goalie's name is above it
      c.font = `600 ${Math.max(15, w / (over ? 26 : 56))}px Rajdhani, sans-serif`; c.textAlign = "center"; c.fillStyle = `rgba(255,255,255,${a})`; c.shadowColor = "#000"; c.shadowBlur = 8; if (s.xg != null) c.fillText(Math.round(s.xg * 100) + "%", Math.max(26, Math.min(w - 26, u)), v - 8); c.shadowBlur = 0;
    }
    function paint(t) {
      raf = 0; [w, h] = cv.size || [cv.clientWidth, cv.clientHeight]; if (!w || !now) return;
      const d = cv.size ? 1 : Math.min(2.4, (window.devicePixelRatio || 1) * Math.max(1, cv.getBoundingClientRect().width / w)), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); const S = now, n = S.length, busy = new Set(fly.map((f) => f.s.key)), mark = held && S.find((s) => s.key === held);
      S.forEach((s, i) => busy.has(s.key) || shot(s, s === mark || s === over_ ? 1 : s.goal ? .95 : mini ? .75 : Math.max(.62, .95 - (n - 1 - i) * .045)));
      if (n && !mini && !fly.length && (mark || !cv.size)) { lock(mark || S[n - 1], mark ? 1 : .9); if (over_ && over_ !== mark && S.includes(over_)) lock(over_, 1); }
      c.globalCompositeOperation = "lighter";
      for (const f of fly) {
        f.p = (t - f.t) / 650; if (f.p < 0) continue; const [X, Y] = at(f.s), e = end(f.s), C = rgb(f.s); shot(f.s, .95, Math.min(1, f.p * 2)); lock(f.s, Math.min(1, f.p * 3));
        if (f.p < 1.25) for (let i = 0; i < 22; i++) { const p = Math.min(1, f.p) - i * .016; if (p < 0) break; const m = p * p, [x, y, z] = P(X + (e - X) * m, Y * (1 - m), .4 + Math.sin(p * 3.14) * 3); c.beginPath(); c.arc(x, y, Math.max(1.4, .88 * z * w * .7 * (1 - i / 26)), 0, 7); c.fillStyle = i ? `rgba(${C},${.5 - i * .022})` : "#fff"; c.fill(); }
        if (f.p > 1 && f.p < 2.4) for (const k of [1, .6]) { ring(e, 0, 3 + (f.p - 1) * (f.s.goal ? 34 : 15) * k); c.strokeStyle = `rgba(${C},${1 - (f.p - 1) / 1.4})`; c.lineWidth = Math.max(1.5, w / 420); c.stroke(); }
      }
      c.globalCompositeOperation = "source-over"; fly = fly.filter((f) => f.p < 2.5); if (fly.length) raf = requestAnimationFrame(paint);
    }
    const draw = () => { if (!raf) raf = requestAnimationFrame(paint); };
    if (document.fonts) document.fonts.ready.then(draw);
    return {
      still(shots, colors, key) { now = shots; tint = colors; held = key; paint(0); return cv; },   // drawn at once, for a shared picture
      film(shots, colors, f) { now = shots; tint = colors; fly = f.map(({ s, p }) => ({ s, t: -650 * p })); paint(0); cancelAnimationFrame(raf); raf = 0; fly = []; return cv; },   // one frame of a video: the pucks in f are p of the way to the net (tools/goalie-reel.js)
      draw, show(shots, fresh, cut, colors) { now = shots; if (colors) tint = colors; if (cut) fly = []; if (fresh && !calm && !mini) fresh.slice(-3).forEach((s, i) => fly.push({ s, t: performance.now() + i * 300 })); draw(); },
      again(s) { if (!calm) fly = [{ s, t: performance.now() }]; draw(); }, hold(key) { if (held !== key) { held = key; draw(); } }, hover(s) { if (over_ !== s) { over_ = s; draw(); } },
      spot(s) { w = cv.clientWidth; h = cv.clientHeight; const [x, y] = P(...at(s)); return [x, y]; },
      // the nearest shot to a point on screen, counting its whole column
      near(X, Y) {
        const b = cv.getBoundingClientRect(), k = b.width / (cv.clientWidth || 1) || 1, x = (X - b.left) / k, y = (Y - b.top) / k; if (!now) return null; w = cv.clientWidth; h = cv.clientHeight; let best = null, far = 24 / Math.min(1, k);
        for (const s of now) { const [x0, y0] = P(...at(s)), [x1, y1] = P(...at(s), tall(s)), dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) - (s.goal ? 5 : 0); if (d < far) { far = d; best = s; } }
        return best;
      },
    };
  }
  return { dress, frame, ice, tones, img, boards: BOARDS, sheet: { ...S, plan: PL / PH } };
})();
