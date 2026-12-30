/* NHL Depth Charts (Team Dossiers 2026-12-22 to 2026-12-25) on goalies.html. The 32 clubs sit in one strip in alphabetical
   order as slanted tiles in their team colours (abbreviations, never logos), plus gold Daily Moves (goalie-wire.js), Injury Tracker (goalie-out.js) and UFA Watch tiles. Clicking a club opens one
   frame: its name, division and AHL and ECHL affiliates, then a row per goalie grouped NHL (with a numbered sweater, the EBUG last), AHL and ECHL (apart again since Goldy, 2026-12-29), and just the names of the prospects in Europe and College / Juniors
   (North America only; European juniors count as Europe); every name opens the goalie sidebar (goalie-drawer.js). Beside each name runs the
   workload tracker (workload-forensics.js): the shots that goalie has faced through the season, with a dot per game. Contracts are in the sidebar only (Goldy, 2026-12-29).
   Under the club's name: a slim plate with its goaltending staff. Two more framed panels follow: its 5v5 Team Defense from Natural Stat Trick,
   and its own Shot Charts from NHL play-by-play (split out by Goldy, 2026-12-29).
   Who is on which club, and in what order, is Goldy's depth sheet (NHL_TEAMS.nhl and .depth in nhl-teams-data.js, built by
   build_nhl_teams.py, owned by the NHL DataViz thread). Reuses the page's $, esc, DATA, byId and openGoalie. */
(async () => {
  const T = window.NHL_TEAMS;
  let wire = null, road = null, work = null, frames = [];   // the goal light frames round the depth chart, Team Defense and Shot Charts
  const grid = $("#tmGrid"), stage = $("#tmStage"), adv = $("#tmAdv"), hbox = $("#tmHeat");
  if (!T || !grid || !stage) return;
  // A goalie on UFA Watch who signs with a club moves to that club's depth chart the day the wire has it (Goldy, 2026-12-30, Cal Petersen); the sheet catches up later
  ((window.GOALIE_WIRE || {}).moves || []).filter((m) => m[2] === "sign").forEach(([, c, , name, id]) => {
    const i = (T.ufa || []).findIndex((u) => u.name === name); if (i < 0 || !T.depth[c]) return;
    const [u] = T.ufa.splice(i, 1);
    if (!T.depth[c].some((r) => r.name === name)) T.depth[c].push({ id: id || null, name, level: u.league, now: `${u.team} (${u.league})`, src: u.src });
  });
  let TEAMS, NUMS = {}, MINOR = {}, MNUM = {};   // MINOR: AHL and ECHL team colors by "AHL:SD"; MNUM: the numbers goalies wear there
  const read = async (f) => (await fetch(f)).json();
  try { [{ teams: TEAMS }, { numbers: NUMS }, { teams: MINOR }, MNUM] = await Promise.all([read("team-colours.json"), read("data/depth/goalie-numbers.json").catch(() => ({ numbers: {} })), read("data/depth/minor-colours.json").catch(() => ({ teams: {} })), read("data/minors/numbers.json").catch(() => ({}))]); } catch { return; }
  const divOf = {}; T.divisions.forEach((d) => d.teams.forEach((c) => (divOf[c] = d)));
  const CLUBS = Object.keys(divOf).sort();


  // The strip: 32 clubs A to Z, then Daily Moves, Injury Tracker and UFA Watch
  const sheet = T.sheet || {};
  grid.innerHTML = CLUBS.map((c) => { const k = TEAMS[c] || {}; return `<button type="button" class="tm-t" data-c="${c}" style="--p:${k.primary};--s:${k.secondary};--a:${k.accent}" aria-label="${esc(k.name || c)}" aria-pressed="false"><span>${c}</span></button>`; }).join("")
    + (window.GOALIE_WIRE ? `<button type="button" class="tm-t tm-ufa-t${GOALIE_WIRE.moves.some((m) => m[0] === GOALIE_WIRE.asOf) ? " new" : ""}" data-c="MOVES" aria-pressed="false"><span>Daily<br>Moves</span></button>` : "")
    + (window.GOALIE_OUT ? `<button type="button" class="tm-t tm-ufa-t" data-c="OUT" aria-pressed="false"><span>Injury<br>Tracker</span></button>` : "")
    + ((T.ufa || []).length ? `<button type="button" class="tm-t tm-ufa-t" data-c="UFA" aria-pressed="false"><span>UFA<br>Watch</span></button>` : "");
  const tiles = [...grid.querySelectorAll(".tm-t")];

  // A coach who works for the affiliate, not the NHL club, sits under the affiliate's name (T.affiliateCoaches; Goldy, 2026-12-23)
  // AHL and ECHL affiliates: T.affiliates when the data has it, otherwise the team most of the club's AHL / ECHL goalies play for
  function affiliates(c) {
    const f = (T.affiliates || {})[c], a = {};
    if (f) { a.AHL = f.ahl || ""; a.ECHL = f.echl || ""; return a; }   // ECHL is empty where the club has no ECHL affiliate
    ["AHL", "ECHL"].forEach((L) => { const n = {};
      (T.depth[c] || []).forEach((r) => { const m = /^(.*) \((AHL|ECHL)\)$/.exec(r.now || ""); if (m && m[2] === L && r.level === L) n[m[1]] = (n[m[1]] || 0) + 1; });
      const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]; if (best) a[L] = best[0]; });
    return a;
  }
  const LV = [["NHL", "var(--t-dev)"], ["AHL", "var(--t-vis)"], ["ECHL", "var(--t-bio)"], ["Europe", "var(--t-psy)"], ["College / Juniors", "var(--t-phy)"]];

  const MV = window.GOALIE_MOVES || null;
  // College / Juniors is North America only: the NCAA, Canadian major junior and the junior leagues below it. European juniors count as Europe.
  const NA = /^(NCAA.*|H-EAST|HE|BIG-?1[0-9]|B1G|NCHC|CCHA|WCHA|ECAC.*|AHA|HOCKEY EAST|ACHA.*|U ?SPORTS|OHL|WHL|QMJHL|LHJMQ|CHL|USHL|NAHL|NCDC|USPHL.*|EHL|BCHL|AJHL|SJHL|MJHL|OJHL|CCHL|NOJHL|SIJHL|QJHL|MHL-CAN|MJAHL|NTDP.*|USNTDP|HIGH-.*|USHS.*|CAHS|U18 ?AAA|OUA|CIS)$/i;
  const lane = (L) => { const i = ["NHL", "AHL", "ECHL"].indexOf(L); return i >= 0 ? i : NA.test(L) ? 4 : 3; };
  const DAY = 864e5, ms = (d) => Date.parse(d + "T00:00:00Z");
  const mvName = new Map(Object.entries(MV ? MV.goalies : {}).map(([id, g]) => [`${g.club}|${g.name}`, +id]));   // sheet rows without an NHL id
  let uid = 0;

  // Nation for the sidebar's flag (off the rows since Goldy, 2026-12-24): the sheet first, then goalies-data.js, then the daily job's bios
  const byName = new Map(DATA.goalies.map((g) => [g.name, g]));   // sheet rows without an NHL id
  // What the sidebar needs for a goalie: the club's own row, with the NHL's id and bio where we have them
  function person(r, c) {
    const id = r.id || mvName.get(`${c}|${r.name}`) || 0, g = byId.get(id) || (!r.id && byName.get(r.name)) || {}, b = ((MV && MV.bios) || {})[id] || [];
    return { id: g.id || id, name: r.name, club: c, born: [r.born, g.born, b[0]].find((x) => /^\d{4}-\d\d-\d\d$/.test(x || "")) || "", nat: r.nat || g.nat || b[1] || "", catches: r.catches || g.catches || "", draft: r.draft || g.draft || "", ebug: r.ebug };
  }
  let people = [];

  // A small goalie-cut sweater from the back, in the club's colours with the goalie's number (Goldy, 2026-12-24). Our own drawing: no crest, no logo, no name.
  // The number is the NHL feed's (the daily job's bios), or data/depth/goalie-numbers.json until the job has read it.
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  // Goalie cut: broad dropped shoulders, wide sleeves and cuffs, and a body that flares to the hem over the chest protector
  const BODY = "M22.5 4.5Q30 8.5 37.5 4.5L48.5 7.5Q51 8.5 52.3 11L59 25.5 47.8 31.5 45 26.5 48 42Q30 45.8 12 42L15 26.5 12.2 31.5 1 25.5 7.7 11Q9 8.5 11.5 7.5Z", BANDS = "M1.6 20.9 14.4 27.5M58.4 20.9 45.6 27.5M10 36.2Q30 39.8 50 36.2";
  const number = (id) => (((MV && MV.bios) || {})[id] || [])[2] || NUMS[id] || "";
  // The one sweater drawing: the depth charts, Daily Moves and the Injury Tracker all use it
  function art(k, n) {
    const light = lum(k.primary) > .3, far = (lum(k.primary) + .05) / (lum(k.secondary) + .05) > 2, ink = !light ? "#fff" : far ? k.secondary : "#0d1211", trim = k.secondary, u = `tmJ${uid++}`;
    return `<defs><clipPath id="${u}"><path d="${BODY}"/></clipPath><linearGradient id="${u}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset=".62" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>
      <g clip-path="url(#${u})"><path d="${BODY}" fill="${k.primary}"/><path d="${BANDS}" fill="none" stroke="#fff" stroke-width="5.4"/><path d="${BANDS}" fill="none" stroke="${trim.toUpperCase() === "#FFFFFF" ? k.primary : trim}" stroke-width="2.6"/><path d="${BODY}" fill="url(#${u}g)"/></g>
      <path class="ol" d="${BODY}"/><path d="M22.5 4.5Q30 8.5 37.5 4.5" fill="none" stroke="${trim.toUpperCase() === "#000000" ? "#fff" : trim}" stroke-width="1.8" stroke-linecap="round"/>
      ${n ? `<text x="30" y="30" text-anchor="middle" fill="${ink}" stroke="${light || lum(trim) > .25 ? "none" : trim}">${n}</text>` : ""}`;
  }
  // The big jersey, with the goalie's last name (Goldy, 2026-12-30: last names on the jerseys are fine), a shoulder yoke, seams and folds
  function jersey(k, n, name) {
    const light = lum(k.primary) > .3, ink = !light ? "#fff" : (lum(k.primary) + .05) / (lum(k.secondary) + .05) > 2 ? k.secondary : "#0d1211", trim = k.secondary.toUpperCase() === "#FFFFFF" ? k.primary : k.secondary, u = `tmB${uid++}`, last = String(name).split(" ").slice(1).join(" ").toUpperCase(), edge = light || lum(k.secondary) > .25 ? "none" : k.secondary;
    return `<svg class="grp-big" viewBox="-2 1 64 47" role="img" aria-label="${esc(name)}${n ? `, number ${n}` : ""}"><defs><clipPath id="${u}"><path d="${BODY}"/></clipPath><linearGradient id="${u}g"><stop stop-opacity=".42"/><stop offset=".24" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset=".76" stop-opacity=".1"/><stop offset="1" stop-opacity=".46"/></linearGradient><linearGradient id="${u}v" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient></defs>
      <g clip-path="url(#${u})"><path d="${BODY}" fill="${k.primary}"/><path d="M0 0H60V8.6Q30 14.5 0 8.6Z" fill="${trim}" opacity=".5"/><path d="${BANDS}" fill="none" stroke="#fff" stroke-width="5.4"/><path d="${BANDS}" fill="none" stroke="${trim}" stroke-width="2.6"/><path d="${BODY}" fill="url(#${u}g)"/><path d="${BODY}" fill="url(#${u}v)"/>
      <path d="M16 27Q18 33 16.5 41M44 27Q42 33 43.5 41M22 37Q23 40 22.5 43M37 38Q36 40 36.5 43M8 14Q10 19 9 24M52 14Q50 19 51 24" fill="none" stroke="#000" stroke-width=".9" opacity=".2" stroke-linecap="round"/><path d="M14 9.5Q13 18 15 26.5M46 9.5Q47 18 45 26.5" fill="none" stroke="#fff" stroke-width=".3" stroke-dasharray=".9 .7" opacity=".5"/></g>
      <path class="ol" d="${BODY}"/><path d="M22.5 4.5Q30 8.5 37.5 4.5" fill="none" stroke="${trim.toUpperCase() === "#000000" ? "#fff" : trim}" stroke-width="1.6" stroke-linecap="round"/>
      <text class="nb" x="30" y="15.6" text-anchor="middle" font-size="${Math.min(4.9, 31 / (last.length * .66 || 1)).toFixed(2)}" fill="${ink}" stroke="${edge}">${esc(last)}</text>${n ? `<text class="no" x="30" y="32.5" text-anchor="middle" fill="${ink}" stroke="${edge}">${n}</text>` : ""}</svg>`;
  }
  window.GRP_ART = { TEAMS, art, jersey, number }; dispatchEvent(new Event("grp-art"));   // the NHL Goalie Zone draws the same jerseys
  const svg = (k, n, team = "") => `<svg class="tm-jy" viewBox="0 0 60 46" role="img" aria-label="${team ? esc(team) + " s" : "S"}weater${n ? `, number ${n}` : ""}">${art(k, n)}</svg>`;
  const sweater = (c, id, no) => svg(TEAMS[c], no || number(id));
  // An AHL or ECHL goalie wears the team of their latest game there, or the club's affiliate before a first game. No number found: a blank sweater
  const farm = (c, L) => Object.keys(MINOR).find((t) => t.startsWith(L + ":") && MINOR[t].name === affiliates(c)[L]) || "";
  function minor(c, L, name) {
    const at = work && work.team(name), t = at && at.startsWith(L + ":") && MINOR[at] ? at : farm(c, L);
    return t ? svg(MINOR[t], (MNUM[name] || {})[t] || "", MINOR[t].name) : "";
  }

  let cur = null;
  function select(c) {
    cur = c;
    tiles.forEach((b) => { const on = b.dataset.c === c; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    frames.forEach((f) => f.light(c));
    if (wire) wire.stop();
    if (work) work.stop();
    if (c === "MOVES") { wire.open(); below(); return; }
    if (c === "OUT") { road.open(); below(); return; }
    if (c === "UFA") { ufaView(); below(); return; }
    clubView(c); if (work) work.start(); defence(c); if (GOALS && hbox) heatMap(c);
  }

  const below = () => { for (const el of [adv, hbox]) if (el) el.hidden = true; };   // the league views have no Team Defense or heat map

  function clubView(c) {
    const left = (id, n) => { const m = MV && MV.goalies[id || mvName.get(`${c}|${n}`)]; return !!(m && m.now && m.now !== c); };   // the feed lists the goalie with another club today
    const k = TEAMS[c] || {}, d = divOf[c], list = ((T.nhl || {})[c] || []).filter((x) => !left(x.id, x.name)), all = (T.depth[c] || []).filter((r) => !left(r.id, r.name));
    const rest = all.filter((r) => !list.some((x) => (r.id && x.id === r.id) || x.name === r.name));
    // The sheet says who belongs to the club; the league of a goalie's latest AHL or ECHL game says which of the two groups they are in
    const down = (r) => (r.level === "AHL" || r.level === "ECHL" ? (work && work.last(r.name)) || r.level : "");
    const at = (r) => { const m = /\(([^()]*)\)$/.exec(r.now || ""); return lane(m ? m[1] : ""); };
    const row_ = (r, o) => { const who = person(r, c); return { n: r.name, id: r.id, who, w: people.push(who) - 1, ...o }; };
    people = [];
    const G = {
      "NHL": list.map((x) => row_(x, { top: true })),
      "AHL": rest.filter((r) => down(r) === "AHL").map((r) => row_(r, { low: "AHL" })),
      "ECHL": rest.filter((r) => down(r) === "ECHL").map((r) => row_(r, { low: "ECHL" })),
      "Europe": rest.filter((r) => r.level === "Prospects" && at(r) !== 4).map((r) => row_(r)),
      "College / Juniors": rest.filter((r) => r.level === "Prospects" && at(r) === 4).map((r) => row_(r)),
    };
    // The emergency backup closes the NHL list, always in 00 (Goldy, 2026-12-24)
    const ebugs = rest.filter((r) => r.level === "EBUG").map((r) => `<li class="ebug"><div class="tm-nm">${sweater(c, 0, "00")}${r.ebug ? `<button type="button" data-w="${people.push(person(r, c)) - 1}">${esc(r.name)}</button>` : `<b>${esc(r.name)}</b>`}<span>EBUG</span></div></li>`).join("");
    const aff = affiliates(c), pros = LV.slice(3).filter(([L]) => G[L].length);   // prospects are names only: no dated games or deals to draw (Goldy, 2026-12-24)
    const row = (g) => `<li><div class="tm-nm">${g.top ? sweater(c, g.who.id) : minor(c, g.low, g.n)}<button type="button" data-w="${g.w}">${esc(g.n)}</button></div>${work ? work.cell(g.who.id, g.n) : ""}</li>`;
    stage.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent}`;
    stage.innerHTML = `<div class="tm-head"><div><small>${esc(d.name)}</small><h3>${esc(k.name || c)}</h3></div>
        ${aff.AHL || aff.ECHL ? `<div class="tm-affs"><small>Affiliates</small>` : "<div>"}<dl class="tm-aff">${["AHL", "ECHL"].filter((L) => aff[L]).map((L) => `<div><dt>${L}</dt><dd>${esc(aff[L])}${((T.affiliateCoaches || {})[c]?.[L] || []).map((p) => `<small>${esc(p.name)}, ${esc(tidy(p.title))}</small>`).join("")}</dd></div>`).join("")}</dl></div></div>
      ${crewPlate(c)}
      <div class="tm-tl"><div class="${work ? "wf-b" : ""}">${work ? work.axis() : ""}
        ${LV.slice(0, 3).map(([L, col]) => G[L].length || (L === "ECHL" && aff.ECHL) ? `<h4><i style="--c:${col}"></i>${L}</h4>${G[L].length ? `<ul>${G[L].map(row).join("")}${L === "NHL" ? ebugs : ""}</ul>` : `<p class="tm-none">No goalies there now</p>`}` : "").join("")}</div>
        ${pros.length ? `<div class="tm-pr">${pros.map(([L, col]) => `<section><h4><i style="--c:${col}"></i>${L}</h4><p class="tm-nm">${G[L].map((g) => `<button type="button" data-w="${g.w}">${esc(g.n)}</button>`).join("")}</p></section>`).join("")}</div>` : ""}</div>`;
  }

  // UFA Watch: affiliate goalies with no NHL contract or prospect rights (Goldy's list); the club tag opens that club
  function ufaView() {
    const u = T.ufa || [];
    stage.style.cssText = "--p:#6b5326;--s:#C9A45C";
    stage.innerHTML = `<div class="tm-head"><div><small>No NHL contract or prospect rights</small><h3>UFA Watch</h3></div></div>
      <div class="tm-ufa">${["AHL", "ECHL"].map((L, j) => { const l = u.filter((x) => x.league === L);
        return l.length ? `<h4><i style="--c:${j ? "var(--t-bio)" : "var(--t-vis)"}"></i>${L}</h4><ul>${l.map((x) => `<li><b>${esc(x.name)}</b><span>${esc(x.team)} · <button type="button" data-c="${esc(x.club)}">${esc(x.club)}</button></span></li>`).join("")}</ul>` : ""; }).join("")}</div>`;
  }

  // Goaltending staff (Goldy's sheet), on a slim plate under the club's name
  const tidy = (t) => (/[a-z]/.test(t) && /[A-Z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The)\b/g, (w) => w.toLowerCase()).replace(/\b(Ahl|Echl|Nhl)\b/g, (w) => w.toUpperCase()));   // some club pages list titles all in capitals or all in lower case
  function crewPlate(c) {
    // Goldy's order (2026-12-24), from the sheet's roles: Director of Goaltending always first, then the NHL coach, the development (AHL) coach and scouts
    const ORDER = ["Director of Goaltending", "NHL Goalie Coach", "Development Goalie Coach (AHL)", "Goaltending Consultant", "Goaltending Scout"], top = (p) => ORDER.indexOf(p.role);
    const l = [...((T.staff || {})[c] || [])].sort((a, b) => top(a) - top(b));
    if (!l.length) return "";
    return `<div class="tm-crew"><section><h4><i style="--c:var(--gold)"></i>Team Goaltending Staff</h4><ul>${l.map((p) => `<li><b>${esc(p.name)}</b><span>${esc(tidy(p.title))}${p.level && p.level !== "Org" && !p.title.includes(p.level) ? ` · ${esc(p.level)}` : ""}</span></li>`).join("")}</ul></section></div>`;
  }

  // Team Defense under the stage (Natural Stat Trick, 5v5, per 60 minutes); lower is better on every measure. One frame in the club's
  // colours (Goldy, 2026-12-22): Rank on the left, a bead per club coloured green (best) to coral (worst); the support map on the
  // right, a colour per corner. Switching clubs slides the club's marker from the last club's spot. Any bead or dot opens its club.
  const DF = T.defence || {}, clubs = Object.keys(DF);
  const M = [
    { k: "sa60", h: "Shots against", u: "per 60 at 5v5", w: "fewest", d: 1 },
    { k: "xga60", h: "Expected Goals Against", u: "per 60 at 5v5", w: "lowest", d: 2 },
    { k: "hdca60", h: "High-danger chances against", u: "per 60 at 5v5", w: "fewest", d: 1 },
    { k: "xgs", h: "Expected Goals per shot", u: "shot quality", w: "lowest", d: 3 },
  ];
  clubs.forEach((c) => (DF[c].xgs = DF[c].xga60 / DF[c].sa60));
  const med = (k) => { const v = clubs.map((c) => DF[c][k]).sort((a, b) => a - b), n = v.length; return n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2; };
  const ext = (k) => { const v = clubs.map((c) => DF[c][k]); return [Math.min(...v), Math.max(...v)]; };
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const KIND = {
    ll: ["Shielded", "fewer shots than most clubs allow, and less dangerous ones", "var(--t-phy)"],
    hl: ["Kept to the outside", "more shots than most clubs allow, but less dangerous ones", "var(--t-dev)"],
    lh: ["Few but dangerous", "fewer shots than most clubs allow, but more dangerous ones", "var(--gold)"],
    hh: ["Under siege", "more shots than most clubs allow, and more dangerous ones", "var(--t-inj)"],
  };
  const MED = {}; M.forEach((m) => clubs.length && (MED[m.k] = med(m.k)));
  const kind = (c) => KIND[(DF[c].sa60 > MED.sa60 ? "h" : "l") + (DF[c].xgs > MED.xgs ? "h" : "l")];
  const rank = (k, c) => 1 + clubs.filter((o) => DF[o][k] < DF[c][k]).length;
  // green through gold to coral, by rank
  const heat = (r) => { const t = (r - 1) / Math.max(1, clubs.length - 1); return t < .5 ? `color-mix(in srgb,var(--gold) ${Math.round(t * 200)}%,var(--t-phy))` : `color-mix(in srgb,var(--t-inj) ${Math.round((t - .5) * 200)}%,var(--gold))`; };
  const nameOf = (o) => esc((TEAMS[o] || {}).name || o);
  const marker = (x, y, r) => `<g class="me" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}"><circle class="pulse" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/><circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/></g>`;
  function strip(m, c) {
    const [lo, hi] = ext(m.k), W = 300, Y = 19, x = (v) => 9 + (v - lo) / (hi - lo || 1) * (W - 18);
    const put = [[x(DF[c][m.k]), 0, 11.5]];   // beads that would touch step up or down, so all 32 can be seen
    const beads = clubs.filter((o) => o !== c).sort((a, b) => DF[a][m.k] - DF[b][m.k]).map((o) => {
      const cx = x(DF[o][m.k]), y = [0, -6.6, 6.6, -13, 13].find((dy) => put.every(([a, b, r]) => Math.hypot(a - cx, b - dy) >= r)) || 0;
      put.push([cx, y, 6.4]);
      return `<circle class="o" data-c="${o}" cx="${cx.toFixed(1)}" cy="${Y + y}" r="2.9" style="fill:${heat(rank(m.k, o))}"><title>${nameOf(o)}: ${DF[o][m.k].toFixed(m.d)}</title></circle>`; }).join("");
    const mx = x(MED[m.k]).toFixed(1);
    return `<svg viewBox="0 0 ${W} 38" role="img" aria-label="${m.h}: ${DF[c][m.k].toFixed(m.d)}, ${ord(rank(m.k, c))} ${m.w} of ${clubs.length}."><line class="tl" x1="6" x2="${W - 6}" y1="${Y}" y2="${Y}"/><line class="md" x1="${mx}" x2="${mx}" y1="3" y2="35"/>${beads}${marker(x(DF[c][m.k]), Y, 7)}</svg>`;
  }
  function scatter(c) {
    const small = adv.clientWidth < 560, W = small ? 330 : 420, H = small ? 350 : 330, L = 26, R = 6, Tp = 6, B = 26, pad = (lo, hi, f) => [lo - (hi - lo) * f, hi + (hi - lo) * f];
    const [x0, x1] = pad(...ext("sa60"), 0.1), [y0, y1] = pad(...ext("xgs"), 0.16);   // room for the corner labels
    const px = (v) => L + (v - x0) / (x1 - x0 || 1) * (W - L - R), py = (v) => H - B - (v - y0) / (y1 - y0 || 1) * (H - Tp - B);
    const mx = px(MED.sa60), my = py(MED.xgs), X = W - R, Y = H - B;
    const at = Object.fromEntries(clubs.map((o) => [o, [px(DF[o].sa60), py(DF[o].xgs)]])), [cx, cy] = at[c];
    const name = (id, tx, ty, a) => `<text class="q" x="${tx}" y="${ty}" text-anchor="${a}" style="fill:${KIND[id][2]}">${KIND[id][0]}</text>`;
    const corner = (id, x, y, w, h, gx, gy) => `<radialGradient id="tmq-${id}" gradientUnits="userSpaceOnUse" cx="${gx}" cy="${gy}" r="230"><stop offset="0" style="stop-color:${KIND[id][2]};stop-opacity:.3"/><stop offset="1" style="stop-color:${KIND[id][2]};stop-opacity:.03"/></radialGradient>
      <rect class="qd${KIND[id] === kind(c) ? " on" : ""}" x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#tmq-${id})"/>`;
    // Labels: try eight spots round each dot and keep the one that covers the least
    const TH = 11, box = [], twin = {}, rest = clubs.filter((o) => o !== c);
    rest.forEach((o, i) => rest.slice(0, i).forEach((q) => { if (!twin[o] && !twin[q] && Math.hypot(at[o][0] - at[q][0], at[o][1] - at[q][1]) < 3) { twin[q] = o; twin[o] = "-"; } }));   // two clubs on one spot share a label
    [["lh", L, Tp], ["hh", X, Tp], ["ll", L, Y - 24], ["hl", X, Y - 24]].forEach(([k, x, y]) => { const w = KIND[k][0].length * 7.6 + 16; box.push([x === L ? x : x - w, y, w, 24]); });
    box.push([cx - 15, cy - 15, 30, 30], [cx + (cx > X - 52 ? -50 : 14), cy - 9, 36, 18]);
    const over = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
    const dots = clubs.map((o) => [at[o][0] - 5, at[o][1] - 5, 10, 10]), lines = [[mx - 1, Tp, 2, Y - Tp], [L, my - 1, X - L, 2]];
    const lab = {};
    rest.filter((o) => twin[o] !== "-").sort((a, b) => at[a][0] - at[b][0]).forEach((o) => { const [x, y] = at[o], TW = twin[o] ? 49 : 21;
      const best = [[7, -5.5], [-7 - TW, -5.5], [-TW / 2, -17], [-TW / 2, 6], [5, -15], [5, 4], [-5 - TW, -15], [-5 - TW, 4], [11, -12], [-11 - TW, -12], [11, 2], [-11 - TW, 2], [-TW / 2, -25], [-TW / 2, 14]].map(([dx, dy], n) => { const b = [x + dx, y + dy, TW, TH];
        const out = b[0] < L + 2 || b[0] + TW > X - 2 || b[1] < Tp || b[1] + TH > Y ? 900 : 0;
        return [out + n * .5 + box.reduce((t, q) => t + over(b, q) * 6, 0) + dots.reduce((t, q) => t + over(b, q), 0) + lines.reduce((t, q) => t + over(b, q), 0), b]; }).sort((p, q) => p[0] - q[0])[0][1];
      box.push(best); lab[o] = best; });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Every club's 5v5 shots against per 60 and expected goals per shot. ${nameOf(c)}: ${kind(c)[0]}.">
      ${corner("lh", L, Tp, mx - L, my - Tp, L, Tp)}${corner("hh", mx, Tp, X - mx, my - Tp, X, Tp)}
      ${corner("ll", L, my, mx - L, Y - my, L, Y)}${corner("hl", mx, my, X - mx, Y - my, X, Y)}
      <line class="md" x1="${mx}" x2="${mx}" y1="${Tp}" y2="${Y}"/><line class="md" x1="${L}" x2="${X}" y1="${my}" y2="${my}"/>
      <path class="rd" d="M${L} ${cy.toFixed(1)}H${cx.toFixed(1)}V${Y}"/>
      ${name("lh", L + 10, Tp + 18, "start")}${name("hh", X - 10, Tp + 18, "end")}${name("ll", L + 10, Y - 10, "start")}${name("hl", X - 10, Y - 10, "end")}
      ${rest.map((o) => `<g class="o" data-c="${o}" style="--c:${kind(o)[2]}"><title>${nameOf(o)}</title><circle class="hit" cx="${at[o][0].toFixed(1)}" cy="${at[o][1].toFixed(1)}" r="9"/><circle cx="${at[o][0].toFixed(1)}" cy="${at[o][1].toFixed(1)}" r="4"/>${lab[o] ? `<text x="${(lab[o][0] + lab[o][2] / 2).toFixed(1)}" y="${(lab[o][1] + 9).toFixed(1)}" text-anchor="middle">${o}${twin[o] ? ` <tspan class="o" data-c="${twin[o]}">${twin[o]}</tspan>` : ""}</text>` : ""}</g>`).join("")}
      ${marker(cx, cy, 9).replace("</g>", `<text x="${(cx + (cx > X - 52 ? -15 : 15)).toFixed(1)}" y="${(cy + 5).toFixed(1)}" text-anchor="${cx > X - 52 ? "end" : "start"}">${c}</text></g>`)}
      <text class="ax" x="${(L + X) / 2}" y="${H - 8}" text-anchor="middle">Shots against per 60 → more</text>
      <text class="ax" transform="translate(13 ${(Tp + Y) / 2}) rotate(-90)" text-anchor="middle">Expected Goals per shot → more dangerous</text></svg>`;
  }
  // Scoring heat map for the club in net (Goldy, 2026-12-22): the Scoring Heat Map's own contour lines and goal dots (goalies-advanced.js),
  // for every shot on goal this club's goalies faced. GOAL_MAP.faced says which club was in net, so traded goalies count for the right one.
  const GOALS = window.GOAL_MAP && window.GOAL_MAP.faced && typeof gmCells === "function" ? window.GOAL_MAP : null;
  const HV = [["goals", "Goals"], ["shots", "Shots"], ["sv", "Save %"]], HS = [["all", "All"], ["0", "5v5"], ["1", "Penalty kill"]];
  // The dots' colours (--gs-* in goalies.html), named and counted in the legend above the rink. Click one to see only those goals.
  const HT = [["--gs-wrist", "Wrist"], ["--gs-snap", "Snap"], ["--gs-slap", "Slap"], ["--gs-back", "Backhand"], ["--gs-tip", "Tip / deflection"], ["--gs-wrap", "Wraparound"], ["--gs-other", "Other"]];
  const typeOf = (s) => { const t = shotTok(s); return HT.some(([k]) => k === t) ? t : "--gs-other"; };
  const hm = { view: "goals", str: "all", type: null, c: null, cells: null };
  function onlyType(el) {
    el.querySelectorAll(".gd").forEach((d) => d.classList.toggle("off", !!hm.type && typeOf(GOALS.shots[+d.dataset.gi]) !== hm.type));
    el.querySelectorAll("button[data-ht]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ht === hm.type));
    el.querySelector(".tm-ht")?.classList.toggle("one", !!hm.type);
  }
  function heatMap(c) {
    const el = hbox, k = TEAMS[c];
    el.hidden = false; el.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent}`;
    hm.c = c; zPalette();
    const code = String.fromCharCode(65 + GOALS.clubs.indexOf(c)), league = GOALS.shots.filter((s) => hm.str === "all" || s[4] === +hm.str), shots = league.filter((s) => GOALS.faced[s.i] === code);
    hm.cells = gmCells({ g: true, view: hm.view, dots: true, shots, league, id: "tmHm" });
    const goals = shots.filter((s) => s[3]), lgG = league.filter((s) => s[3]);
    const svp = shots.length ? 1 - goals.length / shots.length : null, lsv = 1 - lgG.length / Math.max(1, league.length);
    const near = (l) => (l.length ? l.filter((s) => gmDist(s) <= 20).length / l.length : 0);
    const count = (l) => l.reduce((m, s) => ((m[gmZone(s[1], s[2])] = (m[gmZone(s[1], s[2])] || 0) + 1), m), {}), mine = count(goals), all = count(lgG);
    const areas = GM_ZONES.map((z) => ({ n: z.name, g: mine[z.id] || 0, a: goals.length ? (mine[z.id] || 0) / goals.length : 0, b: (all[z.id] || 0) / Math.max(1, lgG.length) })).sort((x, y) => y.g - x.g).slice(0, 6);
    const top = Math.max(.01, ...areas.flatMap((z) => [z.a, z.b]));
    const seg = (list, cur, key, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) => `<button type="button" data-hm="${key}" data-v="${v}" aria-pressed="${v === cur}">${t}</button>`).join("")}</div>`;
    const drawn = goals.filter((s) => s[1] >= 25), types = HT.map(([k, n]) => [k, n, drawn.filter((s) => typeOf(s) === k).length]).filter((t) => t[2]);
    if (!types.some((t) => t[0] === hm.type)) hm.type = null;
    const key = hm.view === "sv" || !types.length ? "" : `<div class="tm-ht"><div role="group" aria-label="Show one shot type">${types.map(([k, n, v]) => `<button type="button" data-ht="${k}" aria-pressed="false" style="--c:var(${k})"><i></i>${n}<b>${v}</b></button>`).join("")}</div></div>`;
    const at = (v) => (v / top * 100).toFixed(1), day = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    el.innerHTML = `<div class="tm-dh"><h3>Shot Charts</h3><div class="tm-hs">${seg(HV, hm.view, "view", "Show")}${seg(HS, hm.str, "str", "Strength")}</div></div>
      <div class="tm-hm"><div class="tm-hg"><div>${key}<div class="rink">${gmMap(hm.cells)}</div></div>
        <div class="tm-hr"><dl class="tm-hk"><div><dt>Goals against</dt><dd>${goals.length}</dd></div><div><dt>Shots on goal</dt><dd>${shots.length.toLocaleString()}</dd></div>
          <div><dt>Save %</dt><dd>${fmtSv(svp)}</dd><small>League ${fmtSv(lsv)}</small></div><div><dt>Goals within 20 ft</dt><dd>${pct(near(goals))}</dd><small>League ${pct(near(lgG))}</small></div></dl>
          <h5>Where the goals come from <span><i></i>${c}<i class="lg"></i>League</span></h5>
          <ul class="tm-ha">${areas.map((z) => `<li><span>${esc(z.n)}</span><em><s style="left:${at(Math.min(z.a, z.b))}%;width:${at(Math.abs(z.a - z.b))}%"></s><u style="left:${at(z.b)}%"></u><i style="left:${at(z.a)}%"></i></em><b>${pct(z.a)}</b><small>${pct(z.b)}</small></li>`).join("")}</ul>
          <p class="tm-hn">${hm.view === "sv" ? "On the map, blue saves more than the league from that spot and coral saves fewer. " : ""}NHL play-by-play, ${day(GOALS.from)} to ${day(GOALS.to)}.</p></div></div></div>`;
    onlyType(el);
  }
  if (GOALS && hbox) {
    hbox.addEventListener("click", (e) => { const b = e.target.closest("button[data-hm]"); if (!b) return; const k = b.dataset.hm, v = b.dataset.v;
      hm[k] = v; heatMap(hm.c); hbox.querySelector(`button[data-hm="${k}"][data-v="${v}"]`).focus(); });
    hbox.addEventListener("click", (e) => { const b = e.target.closest("button[data-ht]"); if (!b) return;
      hm.type = hm.type === b.dataset.ht ? null : b.dataset.ht; onlyType(hbox); });
    hbox.addEventListener("mousemove", (e) => { if (e.target.closest(".rink")) gmHover(e, hm.cells); else hideTip(); });
    hbox.addEventListener("mouseleave", hideTip);
    const redraw = () => hm.c && heatMap(hm.c);   // the map's colours follow light and dark mode
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
    new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  function defence(c) {
    if (!adv || !DF[c]) { if (adv) adv.hidden = true; return; }
    const k = TEAMS[c], d = DF[c], [kn, kt, kc] = kind(c);
    const old = Date.now() - ms(T.defenceAsOf) > 4 * DAY;   // refreshed daily, so the date shows only if the numbers have gone stale
    adv.hidden = false;
    const was = [...adv.querySelectorAll("g.me")].map((g) => [+g.dataset.x, +g.dataset.y]);
    adv.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent}`;
    adv.innerHTML = `<div class="tm-dh"><h3>Team Defense</h3><span>${old ? `As of ${esc(T.defenceAsOf)} · ` : ""}Data courtesy of <a href="https://www.naturalstattrick.com" target="_blank" rel="noopener noreferrer">Natural Stat Trick</a></span></div>
      <div class="tm-adv-g">
        <section><h4>Rank</h4>
          <ul class="tm-strips">${M.map((m) => { const r = rank(m.k, c); return `<li><div class="tm-sh"><b>${m.h}</b><span><em>${d[m.k].toFixed(m.d)}</em> ${m.u}</span></div><div class="tm-sv"><strong style="--c:${heat(r)}">${r}<sup>${ord(r).slice(-2)}</sup></strong><span>${m.w}</span></div>${strip(m, c)}</li>`; }).join("")}</ul>
        </section>
        <section><h4>Defensive support</h4><p>How many shots the goalies face, against how dangerous they are. The dashed lines are the league medians.</p>
          <div class="tm-sc">${scatter(c)}</div>
          <p class="tm-kind" style="--c:${kc}"><b>${kn}</b><span>At 5v5, the ${esc(k.name)} allow ${kt}.</span></p>
        </section>
      </div>`;
    if (was.length && adv.animate && !matchMedia("(prefers-reduced-motion:reduce)").matches) adv.querySelectorAll("g.me").forEach((g, i) => { if (!was[i]) return;
      g.animate([{ transform: `translate(${was[i][0] - g.dataset.x}px,${was[i][1] - g.dataset.y}px)` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }); });
  }
  adv && adv.addEventListener("click", (e) => { const g = e.target.closest(".o[data-c]"); if (g) select(g.dataset.c); });
  grid.addEventListener("click", (e) => { const b = e.target.closest(".tm-t"); if (b) select(b.dataset.c); });
  stage.addEventListener("click", (e) => {
    const u = e.target.closest("button[data-c]"); if (u) { select(u.dataset.c); stage.scrollIntoView({ behavior: "smooth", block: "nearest" }); return; }
    const p = e.target.closest("button[data-w]"); if (p) { const w = people[+p.dataset.w]; openGoalie(w.id, w); }
  });
  frames = [GRP_SKIN(stage.parentElement, { over: () => grid.querySelector(".tm-t.on") })];
  for (const el of [adv, hbox]) if (el) frames.push(GRP_SKIN(el.parentElement));
  // Daily Moves (Goldy, 2026-12-28): every club's call-ups and assignments; goalie-wire.js
  const views = { teams: TEAMS, body: BODY, art, number, farm: (c, name) => { const t = farm(c, "AHL"); return t ? { ...MINOR[t], n: (MNUM[name] || {})[t] || "" } : null; },
    open: (id, name, club) => { const r = [...(T.depth[club] || []), ...((T.nhl || {})[club] || [])].find((x) => (id && x.id === id) || x.name === name) || { id, name }, w = person(r, club); openGoalie(w.id, w); } };
  wire = window.GOALIE_WIRE ? GRP_WIRE(stage, views) : null;
  road = window.GOALIE_OUT ? GRP_OUT(stage, views) : null;   // Injury Tracker (Goldy, 2026-12-28): who is out and when they are expected back
  work = window.WORKLOAD ? GRP_WORK(stage) : null;   // the workload tracker in the chart (Goldy, 2026-12-29); workload-forensics.js
  // the daily job's own date, the older of the two feeds behind these charts, so a missed day shows (Goldy, 2026-12-29: show that we update daily)
  const day = [window.GOALIE_WIRE, window.GOALIE_OUT].filter(Boolean).map((x) => x.asOf).sort()[0], says = document.getElementById("tmDay");
  if (day && says) { says.innerHTML = `Updated daily &middot; <b>${new Date(day + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" })}</b>`; says.hidden = false; }
  select("ANA");   // always opens on Anaheim (Goldy, 2026-12-29)
})();
