/* About > Knowledge Base (about.html#knowledge-base, under Ethics & Standards since 2026-12-11; was Toolkits > Resources and About > Sources): five photo strips as tabs (Knowledge Base, GitHub Files, Journals,
   GRP Reports, Learning Methods). Goldy picked layout C, the Source Map (2026-11-29).
   GitHub: each data file is wired to the pages it feeds, with pulses flowing along the lines; hover or focus a file to light its lines
   (on a phone the lines fold into chips). Journals: the DOAJ table, a page at a time (journalsTable below). GRP Reports: a reading list with a bar for length and
   a dot per research summary; reports show "Coming soon" and do not open until Goldy has reviewed and edited each one (2026-12-11). Data: sources-data.js (window.GRJ_SOURCES). */
(function sourcesView() {
  const S = window.GRJ_SOURCES, box = document.getElementById("resources");
  if (!S || !box) return;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const REPO = S.github.repo, blob = (f) => `${REPO}/blob/main/${f.split("/").map(encodeURIComponent).join("/")}`;
  const GC = { Oracles: "var(--t-hip)", Toolkits: "var(--t-dev)", "NHL Goalie DataViz": "var(--t-stats)", Journals: "var(--t-vis)" };
  const PAGE = { "research.html": "Oracles", "index.html": "Home", "toolkits.html": "Toolkits", "goalie-research-101.html": "Research 101",
    "goalies.html": "NHL Goalie DataViz", "about.html": "About", "data/": "Data folder" };
  const feedsOf = (it) => (it.feeds || "").split(",").map((s) => s.trim().split(" ")[0]).filter(Boolean);
  const day = (d) => { const m = String(d || "").match(/(\d{4})-(\d\d)-(\d\d)/); return m ? new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""; };
  const words = (n) => `${n.toLocaleString("en")} words`;
  const notes = (n) => `${n} research ${n === 1 ? "summary" : "summaries"}`;

  if ($("src-updated")) $("src-updated").textContent = S.updated;

  /* GitHub: the Source Map */
  let fi = 0;
  const mapped = S.github.groups.filter((g) => GC[g.group]), docs = S.github.groups.filter((g) => !GC[g.group]);
  const pages = [...new Set(mapped.flatMap((g) => g.items.flatMap(feedsOf)))];
  $("srp-gh").insertAdjacentHTML("beforeend", `<div class="kb-r"><h3>GitHub Files</h3><p class="src-lead">Each data file in the repository is wired to the pages it powers.</p></div>
    <div class="smap"><svg class="lines" aria-hidden="true"></svg>
      <div class="sm-files">${mapped.map((g) => `<h4 style="--c:${GC[g.group]}">${esc(g.group)}</h4>${g.items.map((it) =>
        `<div class="sm-f" style="--c:${GC[g.group]};--i:${fi++}" data-f="${esc(feedsOf(it).join(" "))}"><b>${esc(it.title)}</b><a href="${blob(it.file)}" target="_blank" rel="noopener">${esc(it.file)}</a><small>${esc(it.line)}</small>${
          feedsOf(it).length ? `<span class="sm-feeds">${feedsOf(it).map((f) => `<span class="sm-chip" style="--c:${GC[g.group]}"><i></i>${esc(PAGE[f] || f)}</span>`).join("")}</span>` : ""}</div>`).join("")}`).join("")}</div>
      <div class="sm-pages">${pages.map((p, i) => `<a class="sm-p" style="--i:${i + 2}" data-p="${esc(p)}" href="${p === "data/" ? `${REPO}/tree/main/data` : esc(p)}"${p === "data/" ? ' target="_blank" rel="noopener"' : ""}>${esc(PAGE[p] || p)}<em>${esc(p)}</em></a>`).join("")}</div>
    </div>
    ${docs.map((g) => `<div class="sm-docs"><h4>${esc(g.group)}</h4>${g.items.map((it) => `<a style="--i:${fi++}" href="${blob(it.file)}" target="_blank" rel="noopener"><b>${esc(it.title)}</b><span>${esc(it.file)}</span><small>${esc(it.line)}</small></a>`).join("")}</div>`).join("")}
    <p class="src-foot">Developers who would like to contribute can request access: email <a href="mailto:info@goaltendingresearch.com?subject=GitHub%20access">info@goaltendingresearch.com</a> with your GitHub username and what you would like to work on.</p>`);

  const map = box.querySelector(".smap"), svg = map.querySelector("svg"), files = [...map.querySelectorAll(".sm-f")];
  function draw() {
    if (map.offsetParent === null || getComputedStyle(svg).display === "none") return;
    const R = map.getBoundingClientRect(); let h = "", fl = "", n = 0;
    files.forEach((f, fi) => { const a = f.getBoundingClientRect();
      f.dataset.f.split(" ").filter(Boolean).forEach((p) => { const pg = map.querySelector(`.sm-p[data-p="${CSS.escape(p)}"]`); if (!pg) return;
        const b = pg.getBoundingClientRect(), x1 = a.right - R.left, y1 = a.top + a.height / 2 - R.top, x2 = b.left - R.left, y2 = b.top + b.height / 2 - R.top, mx = (x1 + x2) / 2;
        const d = `M${x1.toFixed(1)},${y1.toFixed(1)} C${mx.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`, c = f.style.getPropertyValue("--c");
        h += `<path data-fi="${fi}" style="--c:${c}" d="${d}"/>`;
        // A data pulse runs from the file to the page; delays are spread so the map never pulses in step
        fl += `<path class="fl" pathLength="100" data-fi="${fi}" style="--c:${c};--dl:${(-((n++ * 0.77) % 3.2)).toFixed(2)}s" d="${d}"/>`; }); });
    svg.innerHTML = h + fl;
  }
  function light(fi) {
    map.classList.toggle("hl", fi != null);
    const ps = fi == null ? [] : files[fi].dataset.f.split(" ");
    files.forEach((f, i) => f.classList.toggle("on", i === fi));
    map.querySelectorAll(".sm-p").forEach((p) => p.classList.toggle("on", ps.includes(p.dataset.p)));
    svg.querySelectorAll("path").forEach((p) => p.classList.toggle("on", +p.dataset.fi === fi));
  }
  files.forEach((f, i) => { f.addEventListener("mouseenter", () => light(i)); f.addEventListener("mouseleave", () => light(null));
    f.addEventListener("focusin", () => light(i)); f.addEventListener("focusout", () => light(null)); });
  if (window.ResizeObserver) new ResizeObserver(draw).observe(map); else addEventListener("resize", draw);
  document.fonts && document.fonts.ready.then(draw);

  /* GRP Reports: the reading list */
  const reps = S.reports, maxW = Math.max(...reps.map((r) => r.words || 0));
  const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  let ri = 0;
  $("srp-rp").innerHTML = `<div class="kb-r"><h3>GRP Reports</h3><p class="src-lead">Research reports written for the GRP. Each one is a reading of the evidence, not new evidence, and lists every source it used.</p></div>
    <div class="rl-scale" aria-hidden="true"><span>Length</span><span>${words(maxW)}</span></div>
    <ul class="rl">${reps.map((r) => { const c = r.topic ? `var(--t-${r.topic})` : "var(--accent)";
      return `<li style="--c:${c};--i:${ri++}"><div><span class="k">${esc(r.kind)}</span><h3>${esc(r.title)}</h3></div>
        <div class="side"><span>${esc(r.label || day(r.date))}</span><span class="soon">Coming soon</span></div>
        <p>${esc(r.line)}</p>
        <div class="len">${r.words ? `<span class="bar" style="--w:${(70 * r.words / maxW).toFixed(1)}%"></span><span>${words(r.words)}</span>` : `<span>Monthly</span>`}${
          r.notes ? `<span class="dots" aria-hidden="true">${Array.from({ length: r.notes }, (_, j) => `<i style="--j:${j}"></i>`).join("")}</span><span>${notes(r.notes)}</span>` : ""}</div></li>`; }).join("")}</ul>
    ${S.held ? `<div class="rl-wait">${lock}<span>${S.held} more reports are waiting on editorial review and will appear here once approved.</span></div>` : ""}`;

  /* Tabs: the five photo strips in about.html (arrow keys) */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  function play(panel) {   // replay the cards' rise each time a tab opens
    if (still) return; panel.classList.remove("play"); void panel.offsetWidth; panel.classList.add("play");
  }
  function pick(t, focus) {
    tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $(x.getAttribute("aria-controls")).hidden = !on; });
    play($(t.getAttribute("aria-controls")));
    if (focus) t.focus({ preventScroll: true });
    draw();
  }
  tabs.forEach((t, i) => { t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); pick(tabs[e.key === "Home" ? 0 : tabs.length - 1], true); } }); });
  // Opens on Knowledge Base, unless the link names a part inside another tab (#model, #extreme-learning)
  const at = location.hash.length > 1 && $(location.hash.slice(1)), pn = at && at.closest(".src-panel");
  pick(tabs.find((t) => pn && t.id === pn.getAttribute("aria-labelledby")) || tabs[0]);
  if (pn && box.contains(pn)) requestAnimationFrame(() => at.scrollIntoView({ block: "start" }));
  // The Toolkits rail shows one view at a time; when Resources comes into view, redraw the lines
  const shown = () => { const t = tabs.find((x) => x.getAttribute("aria-selected") === "true"); draw(); if (t) play($(t.getAttribute("aria-controls"))); };
  if (window.MutationObserver) new MutationObserver(shown).observe(box, { attributes: true, attributeFilter: ["class"] });
})();

/* Journals: the open-access journal list, a page at a time */
(function journalsTable() {
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
  const country = (c) => { try { return (names && c && names.of(c)) || c; } catch (e) { return c; } };
  // Subscription journals with goalie studies, hand-kept in journals-picks.js
  if (typeof JOURNALS_GOALIE !== "undefined" && $("j-goalie")) $("j-goalie").innerHTML = JOURNALS_GOALIE.map((j) =>
    `<tr><td><a href="${esc(j.url)}" rel="noopener">${esc(j.title)}</a></td><td>${esc(j.publisher)}</td><td><ul class="j-st">${j.studies.map(([t, y, d]) =>
      `<li><a href="https://doi.org/${esc(d)}" rel="noopener">${esc(t)}</a> (${y})</li>`).join("")}</ul></td></tr>`).join("");
  if (typeof JOURNALS === "undefined" || !$("j-body")) return;
  const PAGE = 15, pages = Math.ceil(JOURNALS.length / PAGE);
  let cur = 1;
  $("journals-updated").textContent = JOURNALS_UPDATED;
  function pager() {
    const keep = [...new Set([1, pages, cur - 1, cur, cur + 1])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
    let html = `<button type="button" data-p="prev" ${cur === 1 ? "disabled" : ""} aria-label="Previous page">Previous</button>`;
    keep.forEach((p, i) => {
      if (i > 0 && p - keep[i - 1] > 1) html += `<span class="gap" aria-hidden="true">…</span>`;
      html += `<button type="button" data-p="${p}" ${p === cur ? 'aria-current="page"' : ""} aria-label="Page ${p}">${p}</button>`;
    });
    html += `<button type="button" data-p="next" ${cur === pages ? "disabled" : ""} aria-label="Next page">Next</button>`;
    $("j-pager").innerHTML = html;
  }
  function paint() {
    const from = (cur - 1) * PAGE, rows = JOURNALS.slice(from, from + PAGE);
    $("j-body").innerHTML = rows.map(([t, p, fee, u, c], i) =>
      `<tr style="--i:${i}"><td>${u ? `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>` : esc(t)}</td><td>${esc(p)}</td><td>${esc(country(c))}</td><td class="fee ${fee ? "yes" : "no"}">${fee ? "Fee" : "No fee"}</td></tr>`).join("");
    $("j-count").textContent = `${from + 1}–${from + rows.length} of ${JOURNALS.length} journals`;
    pager();
  }
  $("j-pager").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-p]"); if (!b || b.disabled) return;
    const p = b.dataset.p;
    cur = p === "prev" ? cur - 1 : p === "next" ? cur + 1 : +p;
    paint();
    $("j-count").focus({ preventScroll: true });
    $("j-count").scrollIntoView({ block: "start" });
  });
  paint();
})();
