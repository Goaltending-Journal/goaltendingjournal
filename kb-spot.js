/* About > Knowledge Base Spotlight (layout S3 Overlay, Goldy 2026-12-21): the four section names sit on one framed canvas.
   The open tab (sources-view.js handles the tabs) sets the frame's colour and the small animation drawn here.
   Scenes: 0 GitHub commit graph, 1 Journals shelf of spines, 2 GRP Reports pages stacking, 3 the Loop orbiting the gold Star Bloom.
   It only animates while on screen; with reduced motion it draws each scene's finished frame once. */
(function () {
  const BL = []; for (let i = 0; i < 170; i++) { const t = Math.sqrt((i + .5) / 170), a = i * 2.39996 + .8 * t * t * 6.283; const s = t < .7 ? .35 + .65 * (t / .7) : 1 - (t - .7) / .3 * .75; BL.push([t, a, Math.max(.18, s)]); }
  function bloom(x, cx, cy, R, rot) { x.fillStyle = "#C9A45C"; for (const [t, a, s] of BL) { x.beginPath(); x.arc(cx + Math.cos(a + rot) * t * R, cy + Math.sin(a + rot) * t * R, s * R * .045, 0, 7); x.fill(); } }
  const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
  function scene(x, W, H, i, e, t, col) {
    const S = Math.min(W * .8, H * 1.5), cx = W / 2, cy = H / 2;
    if (i === 0) { // commit graph: main line in gold, two branches in the section colour and pink
      const w = S * .9, ox = cx - w / 2, ys = [cy, cy - S * .16, cy + S * .16], prog = ease(e / 1.8);
      x.lineWidth = 2; x.strokeStyle = "#C9A45C"; x.beginPath(); x.moveTo(ox, ys[0]); x.lineTo(ox + w * prog, ys[0]); x.stroke();
      [[.12, .58, 1, col], [.36, .86, 2, "#ff8fd1"]].forEach(([a, b, k, cc]) => {
        if (prog < a) return; const e2 = Math.min(prog, b); x.strokeStyle = cc; x.beginPath(); x.moveTo(ox + w * a, ys[0]);
        x.bezierCurveTo(ox + w * (a + .05), ys[0], ox + w * (a + .03), ys[k], ox + w * (a + .08), ys[k]); x.lineTo(ox + w * Math.max(a + .08, e2 - .08), ys[k]);
        if (prog > b) x.bezierCurveTo(ox + w * (b - .03), ys[k], ox + w * (b - .05), ys[0], ox + w * b, ys[0]); x.stroke();
        for (let q = a + .12; q < Math.min(e2, b - .08); q += .08) { x.fillStyle = "#0d1211"; x.beginPath(); x.arc(ox + w * q, ys[k], 4, 0, 7); x.fill(); x.stroke(); }
      });
      x.strokeStyle = "#C9A45C"; for (let q = 0; q <= prog + 1e-6; q += .2) { x.fillStyle = "#0d1211"; x.beginPath(); x.arc(ox + w * q, ys[0], 4.5, 0, 7); x.fill(); x.stroke(); }
      x.fillStyle = "#C9A45C"; x.beginPath(); x.arc(ox + w * prog, ys[0], 6 + Math.sin(t * 4) * 1.5, 0, 7); x.fill();
    }
    if (i === 1) { // a shelf of journal spines dropping in
      const n = 28, w = S * .9, ox = cx - w / 2, sw = w / n, base = cy + S * .2, hMax = S * .42;
      for (let k = 0; k < n; k++) { const d = ease((e - k * .04) / .5), hh = hMax * (.45 + .55 * Math.abs(Math.sin(k * 7.3)));
        x.globalAlpha = k % 6 === 0 ? 1 : .3 + .4 * Math.abs(Math.sin(k * 3.1)); x.fillStyle = col; x.fillRect(ox + k * sw + 1, base - hh * d, sw - 2, hh * d); }
      x.globalAlpha = 1; x.fillStyle = "rgba(192,212,208,.35)"; x.fillRect(ox - 6, base + 3, w + 12, 2);
    }
    if (i === 2) { // report pages stacking
      const pw = S * .36, ph = S * .46;
      for (let k = 0; k < 9; k++) { const d = ease((e - k * .15) / .45); if (!d) continue; const px = cx - pw / 2 - 24 + k * 6, py = cy - ph / 2 - 24 + k * 6 - (1 - d) * 26;
        x.globalAlpha = d; x.fillStyle = "#121a19"; x.strokeStyle = col; x.lineWidth = 1.2; x.fillRect(px, py, pw, ph); x.strokeRect(px, py, pw, ph);
        x.fillStyle = col; x.globalAlpha = d * .45; for (let l = 0; l < 5; l++) x.fillRect(px + 12, py + 16 + l * 12, (pw - 24) * (l === 4 ? .45 : 1), 3); }
      x.globalAlpha = 1;
    }
    if (i === 3) { // the Loop orbiting the Star Bloom
      const R = S * .3; x.strokeStyle = "rgba(201,164,92,.35)"; x.setLineDash([1, 8]); x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); x.setLineDash([]);
      ["#5ab8ff", "#ff8fd1", "#3fd8cf"].forEach((cc, k) => { const a = t * .45 + k * 2.094; x.fillStyle = "#0d1211"; x.strokeStyle = cc; x.lineWidth = 2; x.beginPath(); x.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.max(8, S * .035), 0, 7); x.fill(); x.stroke(); });
      bloom(x, cx, cy, R * .55, t * .15);
    }
  }
  const box = document.querySelector(".spot"), cv = document.getElementById("kb-spot");
  if (!box || !cv || !cv.getContext) return;
  const tabs = [...box.querySelectorAll('[role="tab"]')], COL = ["#5ab8ff", "#3fd8cf", "#b896ff", "#C9A45C"];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let x, W = 0, H = 0, sel = 0, t1 = performance.now(), seen = false, raf = 0;
  const t0 = performance.now();
  function fit() { const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; if (!r.width) return false;
    W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); x = cv.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); return true; }
  function frame(now) { if (!W && !fit()) return; x.clearRect(0, 0, W, H);
    scene(x, W, H, sel, still ? 10 : (now - t1) / 1000, still ? 1 : (now - t0) / 1000, COL[sel]); }
  function loop(now) { raf = 0; if (!seen || box.offsetParent === null) return; frame(now); if (!still) raf = requestAnimationFrame(loop); }
  const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
  function sync() { const i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"); if (i < 0) return;
    if (i !== sel) { sel = i; t1 = performance.now(); } box.style.setProperty("--c", COL[sel]); go(); }
  new MutationObserver(sync).observe(box, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
  if (window.IntersectionObserver) new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen) { fit(); t1 = performance.now(); go(); } }).observe(box); else seen = true;
  if (window.ResizeObserver) new ResizeObserver(() => { if (fit()) go(); }).observe(cv);
  sync();
})();
