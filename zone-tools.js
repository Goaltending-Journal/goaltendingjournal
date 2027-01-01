/* Depth Charts, Goalie Radar, the Season Oracle and Scoring Maps inside GoalieZone (Goldy, 2026-12-31: "built into GoalieZone", "keep the frames intact as much as possible").
   They are the same views as on goalies.html, shown in the middle of the stage by loading that page as goalies.html?zone (zone-tools.css takes away
   its menu, header and footer), so the daily numbers, the club frames and the globe stay in one place. Nothing loads until one is opened.
   Addresses: #depth-charts, #goalie-radar, #season-oracle and #scoring-maps; #stats-grid (once #super-grids) and #stats-101 open Goalie Radar on that tab,
   and #stats-101-gsax and the like open Stats 101 at one lesson. Any button with data-learn="gsax" does the same. */
(() => {
  const root = document.getElementById("zone"), box = document.getElementById("znTool"), view = box.querySelector("iframe"), TOOLS = { "depth-charts": ["tmSec", "Depth Charts"], "goalie-radar": ["dtSec", "Goalie Radar"], "season-oracle": ["orSec", "Season Oracle"], "scoring-maps": ["gmSec", "Scoring Maps"] };
  const LESSONS = { primer: "s1-primer", gsaa: "s1-gsaa", "shot-quality": "s1-hd", gsax: "gsaxSec", war: "s1-war", impact: "impSec", "sample-size": "rangeBox", "save-pct": "s1-sv" };
  const btns = [...root.querySelectorAll("#znMore [data-tool]")]; let on = "";
  const team = () => (window.ZONE_MINE && ZONE_MINE.team()) || "";
  const address = (h) => history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
  function open(k, tab, lesson) {
    if (tab && view.src && view.contentWindow.GRP_RADAR) view.contentWindow.GRP_RADAR(tab, lesson);
    if (k === on) { address(k); return; } const was = on; on = k;
    if (k) {
      if (!was) document.getElementById("znAll").click();   // back to All Games behind it
      root.dispatchEvent(new Event("tool")); const [id, name] = TOOLS[k]; view.title = name; box.setAttribute("aria-label", name);
      const t = team(), w = view.contentWindow; if (!view.src) view.src = `${view.dataset.src}=${id}${t ? `&club=${t}` : ""}${tab ? `&tab=${encodeURIComponent(tab)}${lesson ? `&lesson=${lesson}` : ""}` : ""}`; else if (w.grjShowView) w.grjShowView(id);
      address(k);
    } else if (location.hash.slice(1) === was || /^#stats-/.test(location.hash)) address("");
    box.hidden = !k; if (k) root.dataset.tool = k; else delete root.dataset.tool; btns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.tool === k));
    if (k && root.classList.contains("ph")) document.getElementById("znIn").scrollTo({ top: 0 });
  }
  // a game, a camera, the logo, the Vault or TV mode takes the stage back
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || !e.isTrusted) return;
    if (b.dataset.learn) { location.hash = `stats-101-${b.dataset.learn}`; go(); } else if (b.dataset.tool) open(b.dataset.tool === on ? "" : b.dataset.tool); else if (on && (b.dataset.cam || b.dataset.g || b.dataset.p || b.dataset.s || ["znTV", "znReplay", "znMini", "znCal"].includes(b.id))) open("");
  });
  root.addEventListener("mine", () => { const w = view.src && view.contentWindow; if (team() && w && w.GRP_CLUB) w.GRP_CLUB(team()); });   // a new favorite team in Settings
  root.addEventListener("account", () => { if (on) open(""); });   // Sign Up, Account or Privacy opened (zone-account.js)
  addEventListener("keydown", (e) => { if (e.key === "Escape" && on) open(""); });
  const go = () => { const h = location.hash.slice(1); if (/^(stats|super)-grids?$/.test(h)) open("goalie-radar", "Stats Grid"); else if (/^stats-101/.test(h)) { open("goalie-radar", "Stats 101", LESSONS[h.slice(10)] || "s1-primer"); address(h); } else if (TOOLS[h]) open(h); else if (on) open(""); };
  addEventListener("hashchange", go); if (window.ZONE_WORDS) go(); else root.addEventListener("words", go, { once: true });
})();
