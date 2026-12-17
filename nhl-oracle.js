/* Goalie Oracle on goalies.html: the League Strip HUD Goldy picked (2026-12-16), current season only.
   Every goalie with 150+ shots faced is a glowing dot on a slowly turning globe. Pick one (click a dot, the menu, the arrow
   keys or a name in Movers) and the globe turns them to the front and zooms in: their NHL headshot (Goldy's exception for
   this view) sits in the middle with six broadcast frames around it, GSAx, GSAA and GSAR on the left, high- and
   medium-danger save % and Gear on the right. Each stat frame has a Clean Track: one line filled up to the goalie, with the
   league quartiles and median marked. A lower third names the goalie with a storyline from their league ranks. Below, the
   Movers box lists hot and cold streaks, climbers and fallers over the last week.
   Data: oracle-hud-data.js (build_oracle_hud.py). Data courtesy of Natural Stat Trick. GSAR is our own construction.
   Reduced motion skips the turning and count-ups; drawing stops while the view is hidden. */
(function () {
  const sec = document.getElementById("orSec"), H = window.ORACLE_HUD; if (!sec || !H || !H.goalies.length) return;
  const $ = (id) => document.getElementById(id), st = $("orh"), G = H.goalies, N = G.length, TAU = Math.PI * 2;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sgn = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1), sv = (v) => v == null ? "–" : v.toFixed(3).replace(/^0/, "");
  const ord = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  const S = [
    { k: "gsax", l: "Goals saved above expected (GSAx)", f: sgn },
    { k: "gsaa", l: "Goals saved above average (GSAA)", f: sgn },
    { k: "gsar", l: "Goals saved above replacement (GSAR)", f: sgn, x: (g) => "≈ " + (g.gsar / 6).toFixed(1) + " wins · " },
    { k: "hd", l: "High-danger save %", f: sv },
    { k: "md", l: "Medium-danger save %", f: sv }];
  const NM = { gsax: "GSAx", gsaa: "GSAA", gsar: "goals saved above replacement", hd: "high-danger save %", md: "medium-danger save %" };
  const rank = (g, k) => 1 + G.filter((o) => o[k] > g[k]).length;
  const col = (p) => p >= 67 ? "var(--orh-good)" : p >= 34 ? "var(--orh-mid)" : "var(--orh-bad)";
  const sorted = Object.fromEntries(S.map((s) => [s.k, G.map((o) => o[s.k]).filter((v) => v != null).sort((a, b) => a - b)]));
  const q = (k, p) => { const a = sorted[k]; return a[Math.floor(p * (a.length - 1))]; };

  function track(g, s) {
    const a = sorted[s.k], lo = a[0], hi = a[a.length - 1], x = (v) => (100 * (v - lo) / (hi - lo || 1)).toFixed(1), c = col(g["p_" + s.k]);
    return `<div class="trk"><div class="ln" style="--w:${x(g[s.k])}%;--c:${c}"></div>${[.25, .5, .75].map((p, i) => `<i class="${i === 1 ? "md" : ""}" style="left:${x(q(s.k, p))}%"></i>`).join("")}<b style="left:${x(g[s.k])}%;--c:${c}"></b><span><em>${s.f(lo)}</em><em>median ${s.f(q(s.k, .5))}</em><em>${s.f(hi)}</em></span></div>`;
  }
  const frame = (g, s, i) => `<div class="fr" data-i="${i}"><i class="scan"></i><span class="rk" style="--c:${col(g["p_" + s.k])}">#${rank(g, s.k)}</span><small>${s.l}</small><b class="v" data-v="${g[s.k]}" data-k="${i}">${s.f(g[s.k])}</b><em>${s.x ? s.x(g) : ""}${ord(rank(g, s.k))} of ${N}</em>${track(g, s)}</div>`;
  function gearFrame(g) {
    const gr = g.gear;
    const body = gr ? `<ul class="gear">${gr.items.map(([k, v]) => `<li class="${/^TRUE\b/i.test(v) ? "tr" : ""}"><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul><em>${esc(gr.src)}${gr.checked ? " · " + esc(gr.checked) : ""}</em>`
      : `<p class="ng">Gear for ${esc(g.n)} is not in our list yet.</p>`;
    return `<div class="fr gf" data-i="5"><i class="scan"></i><small>Gear</small>${body}</div>`;
  }
  const ini = (n) => n.split(" ").map((w) => w[0]).join("").slice(0, 2);
  const shot = (g) => `<div class="shot"><div class="ph"><b>${esc(ini(g.n))}</b>${g.id ? `<img src="https://assets.nhle.com/mugs/nhl/${esc(H.season)}/${esc(g.t)}/${g.id}.png" alt="${esc(g.n)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div></div>`;
  function story(g) {
    const top = S.filter((s) => rank(g, s.k) <= 3).map((s) => ({ k: s.k, r: rank(g, s.k) })), lead = top.filter((t) => t.r === 1).map((t) => NM[t.k]);
    if (lead.length) return "Leads the NHL in " + lead.join(", ").replace(/, ([^,]*)$/, " and $1");
    if (top.length) return ord(top[0].r) + " in the NHL in " + NM[top[0].k];
    return `${ord(rank(g, "gsax"))} of ${N} in GSAx this season`;
  }
  const rec = (g) => g.w != null ? `${g.w}-${g.l}-${g.otl} · ` : "";
  const lt = (g) => `<div class="lt"><div><span class="tm">${esc(g.t)}</span><span class="nm"><b>${esc(g.n)}</b><span>${g.gp} GP · ${rec(g)}${g.sa} shots${g.c ? " · catches " + esc(g.c) : ""}</span></span><span class="sl">${esc(story(g))}</span></div></div>`;

  function count() {
    if (still) return;
    st.querySelectorAll("b.v").forEach((b) => {
      const v = +b.dataset.v, s = S[+b.dataset.k], pc = s.k === "hd" || s.k === "md", t0 = performance.now();
      const step = (t) => { const u = Math.min(1, (t - t0) / 900), e = 1 - (1 - u) ** 3; b.textContent = s.f(pc ? v * (.85 + .15 * e) : v * e); if (u < 1 && b.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  // ---------- globe: every goalie as a dot, best GSAx at the top of the spiral ----------
  const P = G.map((g, i) => { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const dotCol = (g) => g.gsax >= 5 ? "#3ddc97" : g.gsax >= 1.5 ? "#a4c7c1" : g.gsax > -1.5 ? "#c0d4d0" : g.gsax > -5 ? "#ffc65c" : "#ff5d6c";
  const cv = $("orh-cv"), cx = cv.getContext("2d");
  let W = 0, Hh = 0, rot = 0, tilt = -.3, tt = -.3, tr = null, zoom = 1, tz = 1, cur = 0, on = false, raf = 0;
  function fit() { const r = st.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; Hh = r.height; if (!W) return false; cv.width = W * d; cv.height = Hh * d; cx.setTransform(d, 0, 0, d, 0, 0); return true; }
  const narrow = () => W < 760;
  const centre = () => [W / 2, narrow() ? 190 : Hh * .46];
  function pr([x, y, z], R) {
    const c = Math.cos(rot), s = Math.sin(rot); [x, z] = [x * c - z * s, x * s + z * c];
    const c2 = Math.cos(tilt), s2 = Math.sin(tilt); [y, z] = [y * c2 - z * s2, y * s2 + z * c2];
    const f = 2.8 / (2.8 - z), [ox, oy] = centre(); return [ox + x * R * f, oy + y * R * f, z];
  }
  const radius = () => (narrow() ? Math.min(W, 380) * .4 : Math.min(W, Hh) * .36) * zoom;
  function draw(t) {
    if (tr != null) { const d = ((tr - rot) % TAU + TAU * 1.5) % TAU - TAU / 2; rot += still ? d : d * .06; if (Math.abs(d) < .002) tr = null; } else if (!still) rot += .0012;
    tilt += still ? tt - tilt : (tt - tilt) * .06; zoom += still ? tz - zoom : (tz - zoom) * .05;
    const R = radius(), [ox, oy] = centre(), a = on ? .35 : 1;
    cx.clearRect(0, 0, W, Hh); cx.globalAlpha = a;
    for (let k = 0; k < 3; k++) { cx.beginPath(); cx.ellipse(ox, oy, R * (1.05 + k * .07), R * (.3 + k * .12), k * .5 - .4 + (still ? 0 : t * .00004 * (k % 2 ? 1 : -1)), 0, TAU); cx.strokeStyle = `rgba(164,199,193,${.16 - k * .04})`; cx.lineWidth = 1; cx.stroke(); }
    const gr = cx.createRadialGradient(ox, oy, 0, ox, oy, R); gr.addColorStop(0, "rgba(164,199,193,.16)"); gr.addColorStop(1, "rgba(164,199,193,0)"); cx.fillStyle = gr; cx.beginPath(); cx.arc(ox, oy, R, 0, TAU); cx.fill();
    P.map((p, i) => [...pr(p, R), i]).sort((m, n) => m[2] - n[2]).forEach(([x, y, z, i]) => {
      const sel = i === cur, s = (2 + Math.sqrt(G[i].sa) / 6) * (.6 + (z + 1) * .3) * (sel ? 1.6 : 1);
      cx.globalAlpha = a * (.3 + (z + 1) * .35); cx.fillStyle = dotCol(G[i]); cx.shadowColor = dotCol(G[i]); cx.shadowBlur = sel ? 24 : 8;
      cx.beginPath(); cx.arc(x, y, s, 0, TAU); cx.fill();
    });
    cx.shadowBlur = 0; cx.globalAlpha = 1;
  }
  function focus(i) { const [x, y, z] = P[i]; tr = Math.atan2(-x, z); tt = -Math.atan2(y, Math.hypot(x, z)); tz = 1.25; }
  const visible = () => sec.classList.contains("on") && sec.offsetParent !== null && !document.hidden;
  function loop() { cancelAnimationFrame(raf); const f = (t) => { if (!visible()) { raf = 0; return; } draw(t); raf = still && tr == null ? 0 : requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }

  // ---------- HUD ----------
  let showT = 0;
  function render() {
    if (!fit()) return;
    const g = G[cur]; on = false; clearTimeout(showT); st.classList.remove("live");
    $("orh-hud").innerHTML = `<svg class="lines" id="orh-ln" aria-hidden="true"></svg><div class="ctr" id="orh-ctr">${shot(g)}</div>${S.map((s, i) => frame(g, s, i)).join("")}${gearFrame(g)}${lt(g)}`;
    $("orh-pick").value = cur;
    const fr = [...st.querySelectorAll(".fr")];
    fr.forEach((el, i) => {
      const L = i < 3, r = i % 3; el.style.setProperty("--fx", L ? "-40px" : "40px");
      if (!narrow()) { el.style[L ? "left" : "right"] = "2.5%"; el.style.top = (11 + r * 25) + "%"; el.style.width = "29%"; }
    });
    fit(); const [ox, oy] = centre(), c = $("orh-ctr"); c.style.left = ox + "px"; c.style.top = oy + "px";
    focus(cur); loop();
    showT = setTimeout(() => {
      on = true; st.classList.add("live"); if (still) draw(0);
      fr.forEach((el, i) => setTimeout(() => el.classList.add("on"), still ? 0 : i * 110));
      st.querySelector(".lt").classList.add("on"); count();
      if (narrow()) return;
      const sb = st.getBoundingClientRect(), cb = c.querySelector(".shot").getBoundingClientRect(), cx0 = cb.left - sb.left + cb.width / 2, cy0 = cb.top - sb.top + cb.height / 2, R = cb.width / 2 + 6;
      $("orh-ln").innerHTML = fr.map((el, i) => {
        const b = el.getBoundingClientRect(), L = i < 3, x = (L ? b.right : b.left) - sb.left, y = b.top - sb.top + b.height / 2, a = Math.atan2(y - cy0, x - cx0);
        return `<path d="M${x} ${y}H${x + (L ? 24 : -24)}L${cx0 + Math.cos(a) * R} ${cy0 + Math.sin(a) * R}"/><circle cx="${cx0 + Math.cos(a) * R}" cy="${cy0 + Math.sin(a) * R}" r="3"/>`;
      }).join("");
      requestAnimationFrame(() => $("orh-ln").classList.add("on"));
    }, still ? 0 : 900);
  }
  function set(i) { cur = (i + N) % N; render(); }

  // ---------- Movers ----------
  function movers() {
    const M = H.movers, box = $("orh-mv"); if (!M) { box.hidden = true; return; }
    const row = (r, k) => `<button type="button" data-n="${esc(r.n)}"><span>${esc(r.n)} <small>${esc(r.t)}</small></span><b class="${k}">${k === "up" || k === "down" ? (r.rk > 0 ? "▲ " : "▼ ") + Math.abs(r.rk) : sgn(r.d)}</b></button>`;
    const cols = [["hot", "Hot streak", "GSAx gained, 2+ games"], ["cold", "Cold streak", "GSAx lost, 2+ games"], ["up", "Climbers", "Places up the GSAx list"], ["down", "Fallers", "Places down the GSAx list"]];
    box.innerHTML = `<h3>Movers since ${esc(M.since)}</h3><div class="mvg">${cols.map(([k, t, n]) => `<div><h4>${t}<small>${n}</small></h4>${M[k].length ? M[k].map((r) => row(r, k)).join("") : "<p>None this week</p>"}</div>`).join("")}</div>`;
    box.addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (!b) return; const i = G.findIndex((o) => o.n === b.dataset.n); if (i >= 0) { set(i); st.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "nearest" }); } });
  }

  $("orh-pick").innerHTML = G.map((g, i) => `<option value="${i}">${esc(g.n)} · ${esc(g.t)} · GSAx ${sgn(g.gsax)}</option>`).join("");
  $("orh-pick").addEventListener("change", (e) => set(+e.target.value));
  $("orh-asof").textContent = "as of " + H.asOf; $("orh-season").textContent = `NHL ${H.season.slice(0, 4)}-${H.season.slice(6)}`;
  $("orh-note").textContent = `${N} goalies with ${H.minSA}+ shots faced, all situations, as of ${H.asOf}. GSAx = expected goals against minus goals against. GSAR (goals saved above replacement) is our own measure: replacement level is the pooled save % (${sv(H.rep)}) of the goalies outside the top 64 by shots faced; wins ≈ GSAR ÷ 6. Each track runs from the league's lowest to highest; the small marks are the quartiles and the tall one the median.`;
  cv.addEventListener("click", (e) => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, R = radius(); let best = -1, bd = 900;
    P.forEach((p, i) => { const [px, py, z] = pr(p, R); const d = (px - x) ** 2 + (py - y) ** 2; if (z > -.2 && d < bd) { bd = d; best = i; } });
    if (best >= 0) set(best);
  });
  st.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); set(cur + 1); } if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); set(cur - 1); } });
  movers();
  let rs; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(() => visible() && render(), 200); });
  // the page shows one view at a time (sections get class "on"): draw when this one opens
  new MutationObserver(() => { if (visible()) render(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(sec, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", () => { if (visible() && !raf) loop(); });
  if (visible()) render();
})();
