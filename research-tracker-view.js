/* Research Tracker view on toolkits.html (Goldy, 2026-11-29: one view, three tabs; layout B "Research Lanes").
   Data: research-tracker.js (window.GRJ_TRACKER, kept by the Research Agent from "Goalie research labs and equipment", 29 Nov 2026).
   A directory of who is researching what, not evidence. Flags and emblems are drawn here; no logos or maker branding.
   Active Research: one lane per lab from 2017 to today; each goalie paper is a stop in the lab's topic colour. Clicking a stop
   (or the lab's name) opens a strip under the lane with the paper, the lab's note and its leads. */
(function () {
  const D = window.GRJ_TRACKER, root = document.getElementById("tracker");
  if (!D || !root) return;
  const TN = { hip: "Hip & Groin", inj: "Injury & Safety", eq: "Equipment", vis: "Vision & Anticipation", phy: "Physiology & Training", bio: "Movement & Biomechanics", psy: "Psychology & Cognition", dev: "Development & Coaching", stats: "Performance Analytics" };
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

  // Lanes
  const Y0 = 2017, Y1 = 2027.5, NOW = 2026.92, pos = (y) => ((y + .5 - Y0) / (Y1 - Y0)) * 100;
  const labs = D.active;
  const paperFor = (l, y) => (l.papers || []).find((p) => p.year === y) || (l.latest && new RegExp(`\\b${y}\\b`).test(l.latest.cite) ? { year: y, cite: l.latest.cite, url: l.latest.url } : null);
  const nActive = labs.filter((l) => l.status === "active").length;
  const axis = [2018, 2020, 2022, 2024, 2026].map((y) => `<span style="left:${pos(y)}%">${y}</span>`).join("");
  const lanes = labs.map((l, i) => {
    const c = `var(--t-${l.topics[0]})`, ys = [...l.years].sort(), first = ys[0], last = ys[ys.length - 1];
    return `<li class="tk-lab ${l.status}" style="--c:${c}" data-i="${i}">
      <button type="button" class="tk-nm" aria-expanded="false" aria-controls="tk-x${i}"><span class="tk-fl">${flagsOf(l.place).map(flag).join("")}</span><span><b>${esc(l.name)}</b><small>${esc(l.place)}</small></span></button>
      <div class="tk-lane" role="group" aria-label="Goalie papers from ${esc(l.name)}">
        ${ys.length > 1 ? `<span class="tk-span" style="left:${pos(first)}%;width:${pos(last) - pos(first)}%"></span>` : ""}
        ${l.status === "active" && last ? `<span class="tk-live" style="left:${pos(last)}%;width:${pos(NOW) - pos(last)}%"></span>` : ""}
        ${ys.length ? "" : `<span class="tk-empty">No published goalie papers</span>`}
        ${ys.map((y) => `<button type="button" class="tk-stop" data-y="${y}" style="left:${pos(y)}%" aria-label="${y} goalie paper"><span>${y}</span></button>`).join("")}
      </div>
      <div class="tk-side">${badge(l.status)}${dots(l.topics)}</div>
      <div class="tk-x" id="tk-x${i}" hidden></div>
    </li>`;
  }).join("");

  const bodies = D.bodies.map((b) => {
    const iihf = /test\.rulebook/.test(b.url);
    // The NHL row shows the league's own shield (Goldy's call, 2026-11-29), served from the NHL's logo CDN; the drawn emblem stays as the fallback.
    const nhl = /^NHL\b/.test(b.name), L = "https://assets.nhle.com/logos/nhl/svg/NHL_";
    const mark = nhl ? `<span class="tk-emb logo"><img class="lg-l" src="${L}light.svg" alt="NHL" width="30" height="30" onerror="this.parentNode.classList.add('nologo')"><img class="lg-d" src="${L}dark.svg" alt="NHL" width="30" height="30" onerror="this.parentNode.classList.add('nologo')">${emb(b.kind)}</span>` : `<span class="tk-emb">${emb(b.kind)}</span>`;
    return `<li class="tk-org">${mark}
      <div class="tk-oh"><b>${esc(b.name)}</b><span class="tk-fl">${flagsOf(b.place).map(flag).join("")}</span><small>${esc(b.kind)} · ${esc(b.place)}</small></div>
      <p>${esc(b.note)} ${iihf ? `<span class="tk-prov">Draft rule-book page, link to be confirmed</span>` : ext(b.url, "Source")}</p>
      ${dots(b.topics)}</li>`;
  }).join("");
  const makers = (D.makers || []).map((m) => `<li><b>${esc(m.name)}</b><span>${esc(m.note)}</span></li>`).join("");
  const gaps = D.gaps.map((g) => `<li class="tk-gap" style="--c:var(--t-${g.topics[0]})"><span class="tk-gk">${dots(g.topics)}${g.topics.map((k) => TN[k]).join(" · ")}</span><p>${esc(g.gap)}</p><small><b>Closest:</b> ${esc(g.closest)}${g.landscape === "New" ? " · New gap" : g.landscape ? ` · Landscape gap ${esc(g.landscape)}` : ""}</small></li>`).join("");

  // The Wire: the newest evidence-based studies in the Oracles (data.js), newest year first, each linking to the study
  const REC_ = typeof REC !== "undefined" ? REC : [];
  const wHref = (r) => r.doi ? "https://doi.org/" + r.doi : (r.link || (r.pmid ? "https://pubmed.ncbi.nlm.nih.gov/" + r.pmid + "/" : "research.html#database"));
  const wItems = REC_.filter((r) => r.y).sort((a, b) => b.y - a.y || b.i - a.i).slice(0, 10)
    .map((r) => `<a href="${esc(wHref(r))}" target="_blank" rel="noopener noreferrer" style="--c:var(--t-${esc((r.tp || ["dev"])[0])})"><span></span><strong>${esc(r.t)}</strong><small>${r.y}</small></a>`).join("");
  const wire = wItems ? `<div class="tk-wire" aria-label="Latest evidence-based studies"><div class="lab"><i></i><b>Latest</b></div><div class="tk-wr"><div class="tk-wn">${wItems}<span aria-hidden="true" style="display:contents">${wItems.replace(/<a /g, '<a tabindex="-1" ')}</span></div></div></div>` : "";
  root.innerHTML = `<div class="tk-head"><h2 id="h-tracker">Research Tracker</h2>
      <p class="lead">Who is doing goalie research now, the federations and clubs around it, and what nobody has studied yet.</p>
      <p class="tk-note">A directory, not evidence. Updated ${esc(D.updated)} from the GRP report "Goalie research labs and equipment". Studies themselves live in the Oracles.</p></div>
    <div class="tk-tabs" role="tablist" aria-label="Research Tracker">
      <button role="tab" id="tkt-a" aria-controls="tkp-a" aria-selected="true">Active Research<b>${nActive} active</b></button>
      <button role="tab" id="tkt-f" aria-controls="tkp-f" aria-selected="false" tabindex="-1">Federations &amp; Clubs<b>${D.bodies.length}</b></button>
      <button role="tab" id="tkt-g" aria-controls="tkp-g" aria-selected="false" tabindex="-1">Open Gaps<b>${D.gaps.length}</b></button></div>
    <div class="tk-p" id="tkp-a" role="tabpanel" aria-labelledby="tkt-a">
      ${wire}
      <div class="tk-axis" aria-hidden="true"><span class="tk-ax">${axis}</span></div>
      <ol class="tk-lanes">${lanes}</ol>
      <p class="tk-foot">Each stop is a goalie paper from that lab, in the lab's main topic colour. Click a stop or a lab's name to open it. A moving line runs to today for labs that are still active.</p></div>
    <div class="tk-p" id="tkp-f" role="tabpanel" aria-labelledby="tkt-f" hidden><ul class="tk-orgs">${bodies}</ul>
      ${makers ? `<h3 class="tk-sub">Equipment makers</h3><p class="tk-foot">No maker publishes independent goalie test data.</p><ul class="tk-makers">${makers}</ul>` : ""}</div>
    <div class="tk-p" id="tkp-g" role="tabpanel" aria-labelledby="tkt-g" hidden><ol class="tk-gaps">${gaps}</ol></div>`;

  // Tabs
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const pick = (t) => { tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !on; }); };
  root.querySelector(".tk-tabs").addEventListener("click", (e) => { const t = e.target.closest('[role="tab"]'); if (t) pick(t); });
  root.querySelector(".tk-tabs").addEventListener("keydown", (e) => {
    const i = tabs.indexOf(document.activeElement); if (i < 0 || !/Arrow(Left|Right)/.test(e.key)) return;
    const t = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; pick(t); t.focus();
  });

  // Stops: open a strip under the lane with the paper and the lab
  function open(li, y) {
    const l = labs[+li.dataset.i], x = li.querySelector(".tk-x"), nm = li.querySelector(".tk-nm");
    const same = !x.hidden && x.dataset.y === String(y ?? "");
    root.querySelectorAll(".tk-lab").forEach((o) => { o.classList.remove("open"); o.querySelector(".tk-x").hidden = true; o.querySelector(".tk-nm").setAttribute("aria-expanded", "false"); o.querySelectorAll(".tk-stop").forEach((s) => s.setAttribute("aria-pressed", "false")); });
    if (same) return;
    const p = y ? paperFor(l, y) : (l.latest ? { cite: l.latest.cite, url: l.latest.url, year: null } : null);
    x.dataset.y = y ?? "";
    x.innerHTML = `${y ? `<span class="tk-yr">${y}</span>` : ""}<div class="tk-xb">
        ${p ? `<p class="tk-paper">${y ? "" : "<em>Latest:</em> "}${esc(p.cite)} · ${ext(p.url, /doi\.org/.test(p.url) ? "Open the paper" : "Open the page")}</p>` : `<p class="tk-paper">A goalie paper from this lab in ${y}. <a href="research.html">Find it in the Oracles →</a></p>`}
        <p>${esc(l.note)}</p><small>${esc(l.leads)}${l.funding ? ` · Funding: ${esc(l.funding)}` : ""}</small></div>`;
    x.hidden = false; li.classList.add("open"); nm.setAttribute("aria-expanded", "true");
    if (y) li.querySelector(`.tk-stop[data-y="${y}"]`).setAttribute("aria-pressed", "true");
  }
  root.querySelector(".tk-lanes").addEventListener("click", (e) => {
    const li = e.target.closest(".tk-lab"); if (!li) return;
    const s = e.target.closest(".tk-stop"); if (s) { open(li, +s.dataset.y); return; }
    if (e.target.closest(".tk-nm")) open(li, null);
  });
})();
