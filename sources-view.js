/* About > Sources: three tabs (GitHub, Journals, GRJ Reports). Goldy picked layout C, the Source Map (2026-11-29).
   GitHub: each data file is wired to the pages it feeds; hover or focus a file to light its lines (on a phone the lines fold into chips).
   Journals: the DOAJ table, drawn by the inline script in about.html. GRJ Reports: a reading list with a bar for length and
   a dot per research summary; each report opens in report.html#<slug>. Data: sources-data.js (window.GRJ_SOURCES). */
(function sourcesView() {
  const S = window.GRJ_SOURCES, box = document.getElementById("sources");
  if (!S || !box) return;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const REPO = S.github.repo, blob = (f) => `${REPO}/blob/main/${f.split("/").map(encodeURIComponent).join("/")}`;
  const GC = { Oracles: "var(--t-hip)", Briefs: "var(--t-dev)", "NHL DataViz": "var(--t-stats)", Journals: "var(--t-vis)" };
  const PAGE = { "research.html": "Oracles", "index.html": "Home", "briefs.html": "Briefs", "goalie-research-101.html": "Goalie Research 101",
    "goalies.html": "NHL DataViz", "about.html": "About", "data/": "Data folder" };
  const feedsOf = (it) => (it.feeds || "").split(",").map((s) => s.trim().split(" ")[0]).filter(Boolean);
  const day = (d) => { const m = String(d || "").match(/(\d{4})-(\d\d)-(\d\d)/); return m ? new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""; };
  const words = (n) => `${n.toLocaleString("en")} words`;
  const notes = (n) => `${n} research ${n === 1 ? "summary" : "summaries"}`;

  $("src-updated").textContent = S.updated;

  /* GitHub: the Source Map */
  const mapped = S.github.groups.filter((g) => GC[g.group]), docs = S.github.groups.filter((g) => !GC[g.group]);
  const pages = [...new Set(mapped.flatMap((g) => g.items.flatMap(feedsOf)))];
  const nFiles = S.github.groups.reduce((a, g) => a + g.items.length, 0);
  $("srp-gh").innerHTML = `<p class="src-lead">The whole site lives in a public <a href="${REPO}" target="_blank" rel="noopener">GitHub repository</a>. Each data file below is wired to the pages it powers.</p>
    <div class="smap"><svg class="lines" aria-hidden="true"></svg>
      <div class="sm-files">${mapped.map((g) => `<h4 style="--c:${GC[g.group]}">${esc(g.group)}</h4>${g.items.map((it) =>
        `<div class="sm-f" style="--c:${GC[g.group]}" data-f="${esc(feedsOf(it).join(" "))}"><b>${esc(it.title)}</b><a href="${blob(it.file)}" target="_blank" rel="noopener">${esc(it.file)}</a><small>${esc(it.line)}</small>${
          feedsOf(it).length ? `<span class="sm-feeds">${feedsOf(it).map((f) => `<span class="sm-chip" style="--c:${GC[g.group]}"><i></i>${esc(PAGE[f] || f)}</span>`).join("")}</span>` : ""}</div>`).join("")}`).join("")}</div>
      <div class="sm-pages">${pages.map((p) => `<a class="sm-p" data-p="${esc(p)}" href="${p === "data/" ? `${REPO}/tree/main/data` : esc(p)}"${p === "data/" ? ' target="_blank" rel="noopener"' : ""}>${esc(PAGE[p] || p)}<em>${esc(p)}</em></a>`).join("")}</div>
    </div>
    ${docs.map((g) => `<div class="sm-docs"><h4>${esc(g.group)}</h4>${g.items.map((it) => `<a href="${blob(it.file)}" target="_blank" rel="noopener"><b>${esc(it.title)}</b><span>${esc(it.file)}</span><small>${esc(it.line)}</small></a>`).join("")}</div>`).join("")}
    <p class="src-foot">Developers who would like to contribute can request access: email <a href="mailto:info@goaltendingresearch.com?subject=GitHub%20access">info@goaltendingresearch.com</a> with your GitHub username and what you would like to work on.</p>`;

  const map = box.querySelector(".smap"), svg = map.querySelector("svg"), files = [...map.querySelectorAll(".sm-f")];
  function draw() {
    if (map.offsetParent === null || getComputedStyle(svg).display === "none") return;
    const R = map.getBoundingClientRect(); let h = "";
    files.forEach((f, fi) => { const a = f.getBoundingClientRect();
      f.dataset.f.split(" ").filter(Boolean).forEach((p) => { const pg = map.querySelector(`.sm-p[data-p="${CSS.escape(p)}"]`); if (!pg) return;
        const b = pg.getBoundingClientRect(), x1 = a.right - R.left, y1 = a.top + a.height / 2 - R.top, x2 = b.left - R.left, y2 = b.top + b.height / 2 - R.top, mx = (x1 + x2) / 2;
        h += `<path data-fi="${fi}" style="--c:${f.style.getPropertyValue("--c")}" d="M${x1.toFixed(1)},${y1.toFixed(1)} C${mx.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}"/>`; }); });
    svg.innerHTML = h;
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

  /* GRJ Reports: the reading list */
  const reps = S.reports, maxW = Math.max(...reps.map((r) => r.words || 0));
  const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  $("srp-rp").innerHTML = `<p class="src-lead">Research reports written for the GRJ. Each one is a reading of the evidence, not new evidence, and lists every source it used.</p>
    <div class="rl-scale" aria-hidden="true"><span>Length</span><span>${words(maxW)}</span></div>
    <ul class="rl">${reps.map((r) => { const c = r.topic ? `var(--t-${r.topic})` : "var(--accent)", href = r.slug ? `report.html#${r.slug}` : "";
      return `<li style="--c:${c}"><div><span class="k">${esc(r.kind)}</span><h3>${href ? `<a href="${href}">${esc(r.title)}</a>` : esc(r.title)}</h3></div>
        <div class="side"><span>${esc(r.label || day(r.date))}</span>${href ? `<a href="${href}">Read →</a>` : ""}</div>
        <p>${esc(r.line)}</p>
        <div class="len">${r.words ? `<span class="bar" style="--w:${(70 * r.words / maxW).toFixed(1)}%"></span><span>${words(r.words)}</span>` : `<span>Monthly</span>`}${
          r.notes ? `<span class="dots" aria-hidden="true">${"<i></i>".repeat(r.notes)}</span><span>${notes(r.notes)}</span>` : ""}</div></li>`; }).join("")}</ul>
    ${S.held ? `<div class="rl-wait">${lock}<span>${S.held} more reports are waiting on editorial review and will appear here once approved.</span></div>` : ""}`;

  /* Tabs (counts, arrow keys, remembered in this browser) */
  $("src-n-gh").textContent = nFiles; $("src-n-rp").textContent = reps.length;
  if (typeof JOURNALS !== "undefined") $("src-n-jr").textContent = JOURNALS.length;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  function pick(t, focus) {
    tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $(x.getAttribute("aria-controls")).hidden = !on; });
    try { localStorage.setItem("grj:sources-tab", t.id); } catch (e) {}
    if (focus) t.focus();
    draw();
  }
  tabs.forEach((t, i) => { t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); pick(tabs[e.key === "Home" ? 0 : tabs.length - 1], true); } }); });
  let saved = null; try { saved = localStorage.getItem("grj:sources-tab"); } catch (e) {}
  pick(tabs.find((t) => t.id === saved) || tabs[0]);
  // The About rail shows one section at a time; redraw the lines when Sources comes into view
  if (window.MutationObserver) new MutationObserver(draw).observe(box, { attributes: true, attributeFilter: ["class"] });
})();
