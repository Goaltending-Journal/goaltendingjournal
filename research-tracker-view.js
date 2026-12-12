/* Research Tracker view on toolkits.html (Goldy, 2026-11-29; the Research Lanes and the Federations & Clubs list became one Research Map, 2026-12-11).
   Data: research-tracker.js (window.GRJ_TRACKER, kept by the Research Agent from "Goalie research labs and equipment", 29 Nov 2026).
   A directory of who is researching what, not evidence. Flags and emblems are drawn here; no logos or maker branding.
   Tabs: Research Map (labs, federations and clubs as pins; styles in research-map.css, land in tracker-land.js) and Open Gaps. */
(function () {
  const D = window.GRJ_TRACKER, root = document.getElementById("tracker");
  if (!D || !root) return;
  const TN = { hip: "Hip & Groin", inj: "Injury & Safety", eq: "Equipment", vis: "Vision & Anticipation", phy: "Physiology & Training", bio: "Movement & Biomechanics", psy: "Psychology & Cognition", dev: "Development & Coaching", stats: "Performance Analytics" };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t} <span aria-hidden="true">↗</span></a>`;

  // Flags, drawn (viewBox 24 x 16)
  const FLAG = {
    CA: '<rect width="24" height="16" fill="#fff"/><rect width="6" height="16" fill="#d52b1e"/><rect x="18" width="6" height="16" fill="#d52b1e"/><path fill="#d52b1e" d="M12 3.2l1 2 1.4-.6-.5 2.6 1.6-1.4.4 1.3 1.5-.3-.7 1.9.8.4-2.8 2.2.3 1h-2.5v2.2h-1V11.3H9.5l.3-1-2.8-2.2.8-.4-.7-1.9 1.5.3.4-1.3 1.6 1.4-.5-2.6 1.4.6z"/>',
    US: '<rect width="24" height="16" fill="#fff"/>' + [0, 2.46, 4.92, 7.38, 9.84, 12.3, 14.76].map((y) => `<rect y="${y}" width="24" height="1.23" fill="#b22234"/>`).join("") + '<rect width="10.5" height="8.6" fill="#3c3b6e"/>',
    FI: '<rect width="24" height="16" fill="#fff"/><rect x="6.5" width="3.6" height="16" fill="#003580"/><rect y="6.2" width="24" height="3.6" fill="#003580"/>',
    SE: '<rect width="24" height="16" fill="#006aa7"/><rect x="7" width="3" height="16" fill="#fecc00"/><rect y="6.5" width="24" height="3" fill="#fecc00"/>',
    CZ: '<rect width="24" height="8" fill="#fff"/><rect y="8" width="24" height="8" fill="#d7141a"/><path d="M0 0l11 8-11 8z" fill="#11457e"/>',
    IE: '<rect width="8" height="16" fill="#169b62"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#ff883e"/>',
    INT: '<rect width="24" height="16" rx="2" fill="var(--line)"/><g fill="none" stroke="var(--fog)" stroke-width="1"><circle cx="12" cy="8" r="5.5"/><ellipse cx="12" cy="8" rx="2.4" ry="5.5"/><path d="M6.5 8h11"/></g>',
  };
  const NAME = { CA: "Canada", US: "United States", FI: "Finland", SE: "Sweden", CZ: "Czechia", IE: "Ireland", INT: "International" };
  const flag = (c) => `<svg class="tk-flag" viewBox="0 0 24 16" role="img" aria-label="${NAME[c]}"><title>${NAME[c]}</title>${FLAG[c]}</svg>`;
  const flagsOf = (place) => {
    const p = place.toLowerCase(), out = [];
    if (/finland|jyväskylä/.test(p)) out.push("FI");
    if (/sweden|lund|linköping|swedish/.test(p)) out.push("SE");
    if (/bohemia|czech/.test(p)) out.push("CZ");
    if (/colorado|usa|pittsburgh|carnegie/.test(p)) out.push("US");
    if (/dublin/.test(p)) out.push("IE");
    if (/halifax|toronto|oshawa|ontario|waterloo|hamilton|calgary|ottawa|montréal|brock|guelph|canada|rotman/.test(p)) out.unshift("CA");
    if (/north america/.test(p)) out.push("CA", "US");
    if (/international/.test(p) && !out.length) out.push("INT");
    return [...new Set(out)];
  };
  // Emblems for bodies, drawn by what they are (viewBox 24, stroke icons)
  const EMB = {
    League: '<path d="M12 2.5l7.5 3v6c0 4.6-3.2 8-7.5 10-4.3-2-7.5-5.4-7.5-10v-6z"/><path d="M8 12.5h8M12 8v9"/>',
    Certification: '<circle cx="12" cy="10" r="6.5"/><path d="M9 10l2 2 4-4.2M8.5 15.5L7 21.5l5-2.4 5 2.4-1.5-6"/>',
    Standards: '<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6 8v3M9.5 8v4.5M13 8v3M16.5 8v4.5M20 8v3"/>',
    Federation: '<path d="M5 21.5V3M5 4h12l-2.5 4L17 12H5"/>',
    "Federation research": '<path d="M9.5 3h5M10.5 3v6.5L5 19a1.6 1.6 0 0 0 1.4 2.4h11.2A1.6 1.6 0 0 0 19 19l-5.5-9.5V3"/><path d="M7.4 15h9.2"/>',
    "Club and university": '<path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L3.5 17.5l3 3 5.8-5.8a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    "Analytics event": '<path d="M3.5 20.5h17"/><rect x="5" y="12" width="3" height="6"/><rect x="10.5" y="7" width="3" height="11"/><rect x="16" y="3.5" width="3" height="14.5"/>',
    University: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
  };
  const emb = (k) => `<svg class="emb" viewBox="0 0 24 24" aria-hidden="true">${EMB[k] || EMB[/^University/.test(k) ? "University" : "Federation"]}</svg>`;
  const dots = (ts) => `<span class="tk-dots">${ts.map((k) => `<i style="--c:var(--t-${k})" title="${TN[k]}"></i>`).join("")}</span>`;
  const SL = { active: "Active", small: "Small line", dormant: "Dormant", rules: "Rules and standards" };
  const badge = (s) => `<span class="tk-st ${s}">${SL[s] || s}</span>`;

  const K = 1000 / 360, H = (84 + 58) * K, P = (at) => [(at[1] + 180) * K, (84 - at[0]) * K];
  const labs = D.active.map((x) => ({ ...x, type: "lab" })), bodies = D.bodies.map((x) => ({ ...x, type: "body" }));
  const all = [...labs, ...bodies].map((x, i) => ({ ...x, id: i }));
  const placed = all.filter((x) => x.at), roam = all.filter((x) => !x.at);
  // ties the report names between two places (research-tracker.js "with"), drawn as lines on the map
  const ties = all.flatMap((x) => (x.with || []).map((w) => ({ a: x, b: all.find((y) => y.name.startsWith(w.to)), why: w.why }))).filter((t) => t.b);
  const makers = (D.makers || []).map((m) => `<li><b>${esc(m.name)}</b><span>${esc(m.note)}</span></li>`).join("");

  // The Wire: the newest evidence-based studies in the Oracles (data.js), newest year first, each linking to the study
  const REC_ = typeof REC !== "undefined" ? REC : [];
  const wHref = (r) => r.doi ? "https://doi.org/" + r.doi : (r.link || (r.pmid ? "https://pubmed.ncbi.nlm.nih.gov/" + r.pmid + "/" : "research.html#database"));
  const wItems = REC_.filter((r) => r.y).sort((a, b) => b.y - a.y || b.i - a.i).slice(0, 10)
    .map((r) => `<a href="${esc(wHref(r))}" target="_blank" rel="noopener noreferrer" style="--c:var(--t-${esc((r.tp || ["dev"])[0])})"><span></span><strong>${esc(r.t)}</strong><small>${r.y}</small></a>`).join("");
  const wire = wItems ? `<div class="tk-wire" aria-label="Latest evidence-based studies"><div class="lab"><i></i><b>Latest</b></div><div class="tk-wr"><div class="tk-wn">${wItems}<span aria-hidden="true" style="display:contents">${wItems.replace(/<a /g, '<a tabindex="-1" ')}</span></div></div></div>` : "";
  const usedT = Object.keys(TN).filter((k) => placed.some((x) => x.topics.includes(k)));
  root.innerHTML = `<div class="tk-head"><h2 id="h-tracker">Research Tracker</h2>
      <p class="lead">Where goalie research happens: the labs, and the federations and clubs around them.</p>
      <p class="tk-note">A directory, not evidence. Updated ${esc(D.updated)}. Studies themselves live in the Oracles.</p></div>
    <div class="tk-p" id="tkp-a">
      ${wire}
      <div class="rm" id="rm">
        <div class="rm-wrap"><div class="rm-stage" id="rm-stage">
          <svg class="rm-svg" id="rm-svg" aria-hidden="true"><defs>
            <radialGradient id="rm-sea" cx="50%" cy="45%" r="70%"><stop offset="0" class="s0"/><stop offset="1" class="s1"/></radialGradient>
            <pattern id="rm-dots" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".42" class="dt"/></pattern></defs>
            <rect x="-500" y="-300" width="2000" height="1000" fill="url(#rm-sea)"/>
            <g class="grat">${[-165, -150, -135, -120, -105, -90, -75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165].map((l) => `<line x1="${(l + 180) * K}" x2="${(l + 180) * K}" y1="0" y2="${H}"/>`).join("")}${[75, 60, 45, 30, 15, 0, -15, -30, -45].map((l) => `<line class="${l === 0 ? "eq" : ""}" x1="0" x2="1000" y1="${(84 - l) * K}" y2="${(84 - l) * K}"/>`).join("")}</g>
            <path class="land" d="${window.GRJ_LAND || ""}"/><path class="land dots" d="${window.GRJ_LAND || ""}"/>
            <g id="rm-arcs"></g></svg>
          <div class="rm-pins" id="rm-pins" role="group" aria-label="Map of goalie research places"></div>
          <svg class="rm-rose" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="21"/><circle cx="30" cy="30" r="16" class="in"/><path class="pt" d="M30 4l4 26-4 26-4-26z"/><path class="pt e" d="M4 30l26-4 26 4-26 4z"/><path class="n" d="M30 4l4 26h-8z"/><text x="30" y="-1" text-anchor="middle">N</text></svg>
          <div class="rm-ctl"><div class="rm-reg" role="group" aria-label="Jump to">${[["all", "All"], ["na", "North America"], ["eu", "Europe"]].map(([k, t]) => `<button type="button" data-r="${k}">${t}</button>`).join("")}</div>
            <div class="rm-zm"><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button></div></div>
        </div><aside class="rm-card" id="rm-card" hidden aria-live="polite"></aside></div>
        <div class="rm-key"><div class="rm-tk" role="group" aria-label="Show topics">${usedT.map((k) => `<button type="button" data-k="${k}" aria-pressed="true" style="--c:var(--t-${k})"><i></i>${TN[k]}</button>`).join("")}</div>
          <p class="rm-leg"><span><i class="lab"></i>Lab</span><span><i class="body"></i>Federation or club</span><span><i class="pulse"></i>Active</span><span><i class="dim"></i>Dormant</span><span><i class="tie"></i>Working together</span><span>Drag to move, click a pin to open it</span></p></div>
        <div class="rm-roam"><span>No single home</span>${roam.map((x) => `<button type="button" data-id="${x.id}" style="--c:var(--t-${x.topics[0]})">${emb(x.kind)}${esc(x.name)}</button>`).join("")}</div>
        ${makers ? `<details class="rm-mk"><summary>Equipment makers <small>No maker publishes independent goalie test data.</small></summary><ul class="tk-makers">${makers}</ul></details>` : ""}
      </div></div>`;

  /* Research Map (Goldy, 2026-12-11): an old-school flat world map with glowing pins in each place's main topic colour.
     Pins near each other gather into a numbered bubble ringed in their topic colours; click it to zoom in, or, at the closest zoom,
     to fan its pins out. Click a pin to open its card; partner sites are drawn as arcs. Labs are round pins, federations and clubs diamonds;
     active places pulse, dormant ones are dim. Drag to move; +/- or double-click to zoom; ctrl + scroll zooms too. */
  const stage = $("rm-stage"), svg = $("rm-svg"), pinsEl = $("rm-pins"), card = $("rm-card"), arcsEl = $("rm-arcs");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const off = new Set();
  let W = 0, Ht = 0, cx = 500, cy = 140, z = 1, sel = null, fan = null, anim = 0;
  const pts = Object.fromEntries(placed.map((x) => [x.id, P(x.at)]));
  const zMin = () => Math.max(W / 1000, Ht / H), zMax = () => W / 30;   // closest zoom: about 11 degrees of longitude across
  const clampV = () => { z = Math.min(zMax(), Math.max(zMin(), z));
    const hw = W / 2 / z, hh = Ht / 2 / z; cx = Math.min(1000 - hw, Math.max(hw, cx)); cy = Math.min(H - hh, Math.max(hh, cy)); };
  const toS = ([x, y]) => [(x - cx) * z + W / 2, (y - cy) * z + Ht / 2];
  const fit = (bb, pad = 40) => { const [x0, y0, x1, y1] = bb, zz = Math.min((W - pad * 2) / Math.max(x1 - x0, 1), (Ht - pad * 2) / Math.max(y1 - y0, 1));
    return [(x0 + x1) / 2, (y0 + y1) / 2, zz]; };
  const bbOf = (ids) => { const xs = ids.map((i) => pts[i][0]), ys = ids.map((i) => pts[i][1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const REG = { all: () => bbOf(placed.map((x) => x.id)), na: () => [P([62, -126])[0], P([62, -126])[1], P([30, -58])[0], P([30, -58])[1]], eu: () => [P([67, -11])[0], P([67, -11])[1], P([43, 33])[0], P([43, 33])[1]] };
  const shown = (x) => x.topics.some((k) => !off.has(k));

  function draw() {
    stage.scrollLeft = stage.scrollTop = 0;   // a focused pin near the edge must never scroll the frame
    svg.setAttribute("viewBox", `${cx - W / 2 / z} ${cy - Ht / 2 / z} ${W / z} ${Ht / z}`);
    // gather pins that sit within 30px of each other
    const vis = placed.filter(shown), groups = [];
    vis.forEach((x) => { const [sx, sy] = toS(pts[x.id]);
      const g = groups.find((g) => Math.hypot(g.sx - sx, g.sy - sy) < 30);
      if (g) { g.m.push(x); g.sx = (g.sx * (g.m.length - 1) + sx) / g.m.length; g.sy = (g.sy * (g.m.length - 1) + sy) / g.m.length; } else groups.push({ sx, sy, m: [x] }); });
    let html = "";
    const pin = (x, sx, sy, extra = "") => `<button type="button" class="rm-pin ${x.type} ${x.status}${sel === x.id ? " sel" : ""}" data-id="${x.id}" style="--c:var(--t-${x.topics[0]});left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px${extra}" aria-label="${esc(x.name)}, ${esc(x.place)}" aria-pressed="${sel === x.id}"><i></i><span>${esc(x.name.replace(/\s*\(.*\)$/, ""))}</span></button>`;
    groups.forEach((g) => {
      const key = g.m.map((x) => x.id).sort().join(",");
      if (g.m.length === 1) { const [sx, sy] = toS(pts[g.m[0].id]); html += pin(g.m[0], sx, sy); return; }
      if (fan === key || g.m.some((x) => x.id === sel) && fan === key) {
        const r = 30 + g.m.length * 4;
        g.m.forEach((x, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / g.m.length, px = g.sx + r * Math.cos(a), py = g.sy + r * Math.sin(a);
          html += `<span class="rm-leg-l" style="left:${g.sx}px;top:${g.sy}px;width:${r}px;transform:rotate(${a}rad)"></span>` + pin(x, px, py); });
        html += `<span class="rm-hub" style="left:${g.sx}px;top:${g.sy}px"></span>`; return;
      }
      const cs = g.m.map((x) => `var(--t-${x.topics[0]})`), step = 100 / cs.length;
      const ring = cs.map((c, i) => `${c} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(",");
      html += `<button type="button" class="rm-cl" data-g="${key}" style="left:${g.sx.toFixed(1)}px;top:${g.sy.toFixed(1)}px;--ring:conic-gradient(${ring});--c:${cs[0]}" aria-label="${g.m.length} places: ${esc(g.m.map((x) => x.name).join("; "))}"><b>${g.m.length}</b></button>`;
    });
    // partner sites of the open place
    const s = sel != null && all[sel];
    if (s && s.at && s.also) {
      const [x0, y0] = pts[s.id];
      arcsEl.innerHTML = s.also.map(([la, lo]) => { const [x1, y1] = P([la, lo]), mx = (x0 + x1) / 2, my = Math.min(y0, y1) - Math.hypot(x1 - x0, y1 - y0) * .35;
        return `<path class="arc" style="--c:var(--t-${s.topics[0]})" d="M${x0} ${y0}Q${mx} ${my} ${x1} ${y1}"/>`; }).join("");
      s.also.forEach(([la, lo, lb]) => { const [sx, sy] = toS(P([la, lo])); html += `<span class="rm-sat" style="--c:var(--t-${s.topics[0]});left:${sx}px;top:${sy}px"><i></i><span>${esc(lb)}</span></span>`; });
    } else arcsEl.innerHTML = "";
    arcsEl.innerHTML += ties.filter((t) => t.a.at && t.b.at && shown(t.a) && shown(t.b)).map((t) => { const [x0, y0] = pts[t.a.id], [x1, y1] = pts[t.b.id];
      const d = Math.hypot(x1 - x0, y1 - y0), bend = Math.max(d * .3, 14 / z), mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - bend;
      return `<path class="tie${sel === t.a.id || sel === t.b.id ? " on" : ""}" style="--c:var(--t-${t.a.topics[0]});--c2:var(--t-${t.b.topics[0]})" d="M${x0} ${y0}Q${mx} ${my} ${x1} ${y1}"/>`; }).join("");
    const dp = svg.querySelector("#rm-dots"), u = 5 / z; dp.setAttribute("width", u); dp.setAttribute("height", u);
    const dc = dp.firstElementChild; dc.setAttribute("cx", u / 2); dc.setAttribute("cy", u / 2); dc.setAttribute("r", .7 / z);
    pinsEl.innerHTML = html;
  }
  function go(tcx, tcy, tz, fast) {
    cancelAnimationFrame(anim);
    const a = [cx, cy, z], t0 = performance.now(), d = still || fast ? 0 : 650;
    (function step(t) { const k = d ? Math.min(1, (t - t0) / d) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      // zoom moves on a log scale so it feels even
      z = Math.exp(Math.log(a[2]) + (Math.log(tz) - Math.log(a[2])) * e); cx = a[0] + (tcx - a[0]) * e; cy = a[1] + (tcy - a[1]) * e;
      const keepZ = z; clampV(); if (k < 1) z = keepZ; draw(); if (k < 1) anim = requestAnimationFrame(step); })(t0);
  }
  const goFit = (bb, pad) => { const [x, y, zz] = fit(bb, pad); const zc = Math.min(zMax(), Math.max(zMin(), zz)); go(x, y, zc); };
  function size() { const r = stage.getBoundingClientRect(); const fw = W ? W : 0; W = r.width; Ht = r.height; if (!fw) { const [x, y, zz] = fit(REG.all(), 46); cx = x; cy = y; z = zz; } clampV(); draw(); }

  // The card
  const years = (x) => { const ps = (x.papers || []).slice().sort((a, b) => a.year - b.year); return ps; };
  // The NHL card shows the league's own shield (Goldy's call, 2026-11-29), from the NHL's logo CDN, with the drawn emblem as the fallback
  const NL = "https://assets.nhle.com/logos/nhl/svg/NHL_";
  const NHLMARK = `<span class="tk-emb logo rm-nhl"><img class="lg-l" src="${NL}light.svg" alt="NHL" width="22" height="22" onerror="this.parentNode.classList.add('nologo')"><img class="lg-d" src="${NL}dark.svg" alt="NHL" width="22" height="22" onerror="this.parentNode.classList.add('nologo')">${emb("League")}</span>`;
  const tieHtml = (id) => { const ts = ties.filter((t) => t.a.id === id || t.b.id === id); if (!ts.length) return "";
    return `<div class="rm-with"><span>Works with</span>${ts.map((t) => { const o = t.a.id === id ? t.b : t.a;
      return `<button type="button" data-id="${o.id}" style="--c:var(--t-${o.topics[0]})"><i></i><b>${esc(o.name.replace(/\s*\(.*\)$/, ""))}</b><small>${esc(t.why)}</small></button>`; }).join("")}</div>`; };
  function openCard(id) {
    const x = all[id]; sel = id; fan = fan && x.at ? fan : null;
    const ps = years(x), c = `var(--t-${x.topics[0]})`;
    const lane = x.type === "lab" ? (ps.length ? `<div class="rm-lane" aria-label="Goalie papers by year">${[2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => {
        const p = ps.find((q) => q.year === y); return p ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" title="${esc(p.cite)}"><i></i><b>${y}</b></a>` : `<span><i></i></span>`; }).join("")}</div>`
        : `<p class="rm-none">No published goalie papers yet.</p>`) : "";
    const link = x.type === "lab" ? (x.latest ? ext(x.latest.url, `Latest: ${esc(x.latest.cite)}`) : "") : (/test\.rulebook/.test(x.url) ? `<span class="tk-prov">Draft rule-book page, link to be confirmed</span>` : ext(x.url, "Source"));
    card.style.setProperty("--c", c);
    card.innerHTML = `<button type="button" class="rm-x" aria-label="Close">×</button>
      <div class="rm-ch"><span class="tk-fl">${flagsOf(x.place).map(flag).join("")}</span>${badge(x.status)}</div>
      <h3>${/^NHL\b/.test(x.name) ? NHLMARK : x.type === "body" ? emb(x.kind) : ""}${esc(x.name)}</h3><small class="rm-pl">${x.type === "body" ? esc(x.kind) + " · " : ""}${esc(x.place)}</small>
      <div class="rm-tp">${x.topics.map((k) => `<span style="--c:var(--t-${k})"><i></i>${TN[k]}</span>`).join("")}</div>
      ${lane}<p>${esc(x.note)}</p>
      ${tieHtml(id)}
      ${x.leads ? `<small class="rm-ld">${esc(x.leads)}${x.funding ? ` · Funding: ${esc(x.funding)}` : ""}</small>` : ""}
      <div class="rm-lk">${link}</div>`;
    card.hidden = false; card.classList.remove("in"); void card.offsetWidth; card.classList.add("in");
    if (x.at) {   // bring the pin into view, clear of the card on wide screens
      const [px, py] = pts[id], wide = W > 700, room = wide ? W - 340 : W;
      const [sx, sy] = toS([px, py]);
      if (sx < 30 || sx > room - 30 || sy < 30 || sy > Ht - 30) go(px + (wide ? 170 / z : 0), py, z); else draw();
    } else draw();
  }
  function closeCard() { sel = null; card.hidden = true; draw(); }
  card.addEventListener("click", (e) => { if (e.target.closest(".rm-x")) { closeCard(); return; } const b = e.target.closest(".rm-with [data-id]"); if (b) openCard(+b.dataset.id); });

  pinsEl.addEventListener("click", (e) => {
    const p = e.target.closest(".rm-pin"); if (p) { openCard(+p.dataset.id); return; }
    const c = e.target.closest(".rm-cl"); if (!c) return;
    const ids = c.dataset.g.split(",").map(Number), bb = bbOf(ids);
    const [x, y, zz] = fit([bb[0] - 2, bb[1] - 2, bb[2] + 2, bb[3] + 2], 60);
    if (z < zMax() * .97 && (bb[2] - bb[0] > .3 || bb[3] - bb[1] > .3)) { fan = null; go(x, y, Math.min(zMax(), zz)); }
    else { fan = c.dataset.g; draw(); }
  });
  root.querySelector(".rm-roam").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) openCard(+b.dataset.id); });
  root.querySelector(".rm-ctl").addEventListener("click", (e) => {
    const r = e.target.closest("[data-r]"); if (r) { fan = null; goFit(REG[r.dataset.r](), r.dataset.r === "all" ? 46 : 20); return; }
    const b = e.target.closest("[data-z]"); if (b) { fan = null; go(cx, cy, Math.min(zMax(), Math.max(zMin(), z * (b.dataset.z > 0 ? 1.8 : 1 / 1.8)))); }
  });
  root.querySelector(".rm-tk").addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k;
    // the first click shows only that topic; later clicks add or remove topics; turning the last one off shows them all again
    if (!off.size) { usedT.forEach((t) => t !== k && off.add(t)); } else if (off.has(k)) off.delete(k); else off.add(k);
    if (off.size >= usedT.length) off.clear();
    root.querySelectorAll(".rm-tk button").forEach((x) => x.setAttribute("aria-pressed", String(!off.has(x.dataset.k))));
    root.querySelector(".rm-tk").classList.toggle("some", off.size > 0);
    if (sel != null && !shown(all[sel])) closeCard(); fan = null; draw();
  });
  // Drag, pinch, double-click and ctrl + scroll
  const ptrs = new Map(); let last = null, moved = 0;
  stage.addEventListener("pointerdown", (e) => { if (e.target.closest("button,a,.rm-card")) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); stage.setPointerCapture(e.pointerId); moved = 0; last = null; cancelAnimationFrame(anim); stage.classList.add("drag"); });
  stage.addEventListener("pointermove", (e) => { if (!ptrs.has(e.pointerId)) return; const p0 = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (last) { z *= d / last; } last = d; }
    else { cx -= (e.clientX - p0[0]) / z; cy -= (e.clientY - p0[1]) / z; moved += Math.abs(e.clientX - p0[0]) + Math.abs(e.clientY - p0[1]); }
    if (moved > 3) fan = null; clampV(); draw(); });
  const up = (e) => { ptrs.delete(e.pointerId); last = null; if (!ptrs.size) stage.classList.remove("drag"); };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  const zoomAt = (f, ex, ey) => { const r = stage.getBoundingClientRect(), mx = cx + (ex - r.left - W / 2) / z, my = cy + (ey - r.top - Ht / 2) / z;
    const nz = Math.min(zMax(), Math.max(zMin(), z * f)); go(mx - (ex - r.left - W / 2) / nz, my - (ey - r.top - Ht / 2) / nz, nz, true); };
  stage.addEventListener("dblclick", (e) => { if (e.target.closest("button,.rm-card")) return; fan = null; zoomAt(2, e.clientX, e.clientY); });
  stage.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); fan = null; zoomAt(Math.exp(-e.deltaY * .004), e.clientX, e.clientY); }, { passive: false });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) closeCard(); });
  // Draw once the Tracker is on screen (the view starts hidden)
  if (window.ResizeObserver) new ResizeObserver(() => { if (stage.offsetParent) size(); }).observe(stage); else addEventListener("resize", size);
})();
