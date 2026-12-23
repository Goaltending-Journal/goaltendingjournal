/* Depth Charts view on goalies.html. Layout "B Contract Timeline" (Goldy, 2026-12-22). The 32 clubs sit in one strip in alphabetical
   order as slanted tiles in their team colours (abbreviations, never logos), plus a gold UFA Watch tile. Clicking a club opens one
   frame: its name, division and AHL and ECHL affiliates, then a row per goalie grouped NHL, AHL / ECHL, Europe and College / Juniors
   (North America only; European juniors count as Europe), with nation and age under the name. Between name and contract sits the
   Elevator: this season's games, on one line per league the goalie has played in. Each contract is drawn across the seasons to the one it ends in, cap hit and agent at
   its end. Under the club's name: a slim plate with its goaltending staff and EBUG. Below the frame: its 5v5 team defence from Natural Stat Trick.
   Who is on which club, and in what order, is Goldy's depth sheet (NHL_TEAMS.nhl and .depth in nhl-teams-data.js, built by
   build_nhl_teams.py, owned by the NHL DataViz thread). Reuses the page's $, esc, DATA, byId and openGoalie. */
(async () => {
  const T = window.NHL_TEAMS;
  const grid = $("#tmGrid"), stage = $("#tmStage"), adv = $("#tmAdv");
  if (!T || !grid || !stage) return;
  let TEAMS;
  try { TEAMS = (await (await fetch("team-colours.json")).json()).teams; } catch { return; }
  const SEASON = "2026-27", Y0 = +SEASON.slice(0, 4), NY = 8;
  const divOf = {}; T.divisions.forEach((d) => d.teams.forEach((c) => (divOf[c] = d)));
  const CLUBS = Object.keys(divOf).sort();


  // The strip: 32 clubs A to Z, then UFA Watch
  const sheet = T.sheet || {};
  grid.innerHTML = CLUBS.map((c) => { const k = TEAMS[c] || {}; return `<button type="button" class="tm-t" data-c="${c}" style="--p:${k.primary};--s:${k.secondary};--a:${k.accent}" aria-label="${esc(k.name || c)}" aria-pressed="false"><span>${c}</span></button>`; }).join("")
    + ((T.ufa || []).length ? `<button type="button" class="tm-t tm-ufa-t" data-c="UFA" aria-pressed="false"><span>UFA Watch</span></button>` : "");
  const tiles = [...grid.querySelectorAll(".tm-t")];

  // AHL and ECHL affiliates: T.affiliates when the data has it, otherwise the team most of the club's AHL / ECHL goalies play for
  function affiliates(c) {
    const f = (T.affiliates || {})[c], a = {};
    if (f) { a.AHL = f.ahl || ""; a.ECHL = f.echl || ""; return a; }   // ECHL is empty where the club has no ECHL affiliate
    ["AHL", "ECHL"].forEach((L) => { const n = {};
      (T.depth[c] || []).forEach((r) => { const m = /^(.*) \((AHL|ECHL)\)$/.exec(r.now || ""); if (m && m[2] === L && r.level === L) n[m[1]] = (n[m[1]] || 0) + 1; });
      const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]; if (best) a[L] = best[0]; });
    return a;
  }
  const money = (v) => (v >= 1e6 ? `$${+(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1e3)}K`);
  const seasons = (ends) => { const m = /^(\d{4})/.exec(ends || ""); return m ? Math.min(NY, Math.max(1, +m[1] - Y0 + 1)) : 0; };
  const LV = [["NHL", "var(--t-dev)"], ["AHL / ECHL", "var(--t-vis)"], ["Europe", "var(--t-psy)"], ["College / Juniors", "var(--t-phy)"]];

  // The Elevator (Goldy, 2026-12-22): this season's games on five league lanes, one dot per game. NHL dates come from the shot data
  // (goal-map-data.js). Other leagues come from the daily log (goalie-moves-data.js, which may not exist yet): games before the
  // log began have no date, so they are hollow dots in their own column; later ones sit between the two pulls that caught them.
  // The line joins two games only when their order is known, so it never claims a move we haven't seen.
  const GM = window.GOAL_MAP || null, MV = window.GOALIE_MOVES || null;
  const LANES = [["NHL", "var(--t-dev)"], ["AHL", "var(--t-vis)"], ["ECHL", "var(--t-bio)"], ["Europe", "var(--t-psy)"], ["College / Juniors", "var(--t-phy)"]];
  // College / Juniors is North America only: the NCAA, Canadian major junior and the junior leagues below it. European juniors count as Europe.
  const NA = /^(NCAA.*|H-EAST|HE|BIG-?1[0-9]|B1G|NCHC|CCHA|WCHA|ECAC.*|AHA|HOCKEY EAST|ACHA.*|U ?SPORTS|OHL|WHL|QMJHL|LHJMQ|CHL|USHL|NAHL|NCDC|USPHL.*|EHL|BCHL|AJHL|SJHL|MJHL|OJHL|CCHL|NOJHL|SIJHL|QJHL|MHL-CAN|MJAHL|NTDP.*|USNTDP|HIGH-.*|USHS.*|CAHS|U18 ?AAA|OUA|CIS)$/i;
  const lane = (L) => { const i = ["NHL", "AHL", "ECHL"].indexOf(L); return i >= 0 ? i : NA.test(L) ? 4 : 3; };
  const DAY = 864e5, ms = (d) => Date.parse(d + "T00:00:00Z"), S0 = ms(GM && GM.from ? GM.from : `${Y0}-10-01`);
  const S1 = Math.max(S0 + 28 * DAY, ...[GM && GM.to, MV && MV.asOf].filter(Boolean).map(ms)), SPAN = (S1 - S0) / DAY;
  const dayOf = (d) => (ms(d) - S0) / DAY, label = (n) => new Date(S0 + n * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const gmIdx = new Map((GM ? GM.goalies : []).map((g, i) => [g[0], i]));
  const LOG0 = MV ? dayOf(MV.logStarted) : Infinity;
  const GAP = 18, TOP = 9;   // a row draws only the lanes its goalie has played in (Goldy, 2026-12-22), top league first

  const mvName = new Map(Object.entries(MV ? MV.goalies : {}).map(([id, g]) => [`${g.club}|${g.name}`, +id]));   // sheet rows without an NHL id
  function season(id, gp) {
    const dated = [], undated = [0, 0, 0, 0, 0], m = MV && id ? MV.goalies[id] : null;
    const nhlDays = gmIdx.has(id) ? (GM.daily[gmIdx.get(id)] || []) : [];
    nhlDays.forEach(([i]) => dated.push({ d: dayOf(GM.dates[i]), l: 0, t: `NHL, ${label(dayOf(GM.dates[i]))}` }));
    const total = Math.max(gp || 0, m ? m.stops.filter((x) => x.league === "NHL").reduce((n, x) => n + x.gp, 0) : 0);
    undated[0] = Math.max(0, total - dated.length);
    if (m) {
      m.stops.filter((x) => x.league !== "NHL").forEach((x) => {
        let logged = 0;
        m.events.filter((e) => e.league === x.league && e.team === x.team).forEach((e) => {
          const n = Math.max(1, e.added || 1), a = Math.max(0, dayOf(e.since)), b = dayOf(e.seen); logged += n;
          for (let j = 0; j < n; j++) dated.push({ d: Math.min(SPAN, a + (b - a) * (j + .5) / n), l: lane(x.league), t: `${x.team} (${x.league}), by ${label(b)}`, a, b });
        });
        undated[lane(x.league)] += Math.max(0, x.gp - logged);
      });
    }
    dated.sort((p, q) => p.d - q.d);
    return { dated, undated, minors: undated.slice(1).some(Boolean) };
  }
  function path(S, LY) {
    let d = "", prev = null;
    S.dated.forEach((g) => {
      const x = (g.d / SPAN * 100).toFixed(2), y = LY(g.l);
      const clash = prev && prev.l !== g.l && (g.a != null && prev.d >= g.a || prev.b != null && g.d <= prev.b);   // caught in the same pull: order unknown
      const known = prev && !clash && (prev.d >= LOG0 || (prev.l === g.l && !S.minors && g.d - prev.d <= 14));
      if (!known) d += `M${x} ${y}`;
      else if (prev.l === g.l) d += `L${x} ${y}`;
      else { const w = Math.min(4, (g.d - prev.d) / SPAN * 100), x0 = x - w, m = x0 + w / 2; d += `L${x0.toFixed(2)} ${LY(prev.l)}C${m.toFixed(2)} ${LY(prev.l)} ${m.toFixed(2)} ${y} ${x} ${y}`; }
      prev = g;
    });
    return d;
  }
  let runs = [], uid = 0;
  function elevator(g) {
    const S = season(g.id || mvName.get(`${cur}|${g.n}`), g.gp), k = `tmG${uid++}`, n = [0, 0, 0, 0, 0];
    S.dated.forEach((x) => n[x.l]++); S.undated.forEach((u, l) => (n[l] += u));
    const used = LANES.map((_, l) => l).filter((l) => n[l]), LY = (l) => TOP + used.indexOf(l) * GAP, H = TOP * 2 + Math.max(0, used.length - 1) * GAP;
    if (!used.length) return `<div class="tm-el off" style="height:${H}px"><u style="top:${TOP}px"></u></div>`;
    const most = Math.max(...S.undated), gap = Math.min(6, 78 / Math.max(1, most - 1)), end = S.dated[S.dated.length - 1];
    runs.push(S.dated.map((x) => [x.d, x.l, LY(x.l)]));
    return `<div class="tm-el" style="height:${H}px" role="img" aria-label="Games this season: ${LANES.map(([L], l) => (n[l] ? `${L} ${n[l]}` : "")).filter(Boolean).join(", ")}${end ? `. Last dated game ${label(end.d)}` : ""}">
      ${used.map((l) => `<u class="lit" style="top:${LY(l)}px;--c:${LANES[l][1]}"></u>`).join("")}
      <div class="tm-un">${S.undated.map((u, l) => Array.from({ length: u }, (_, j) => `<i style="left:${(j * gap).toFixed(1)}px;top:${LY(l)}px;--c:${LANES[l][1]}"></i>`).join("")).join("")}</div>
      <div class="tm-dt"><div class="tm-rv"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${used.length > 1 ? `<defs><linearGradient id="${k}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${LY(used[0])}" y2="${LY(used[used.length - 1])}">${used.map((l, j) => `<stop offset="${(j / (used.length - 1)).toFixed(3)}" style="stop-color:${LANES[l][1]}"/>`).join("")}</linearGradient></defs>` : ""}<path d="${path(S, LY)}" style="stroke:${used.length > 1 ? `url(#${k})` : LANES[used[0]][1]}"/></svg>
        ${S.dated.map((x) => `<i style="left:${(x.d / SPAN * 100).toFixed(2)}%;top:${LY(x.l)}px;--c:${LANES[x.l][1]}" title="${esc(x.t)}"></i>`).join("")}</div>${end ? `<b></b>` : ""}</div></div>`;
  }
  // One date control moves every row at once; it plays through the season when a club opens
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0;
  function setDay(t) {
    const heads = stage.querySelectorAll(".tm-el:not(.off)");
    stage.style.setProperty("--t", `${((1 - t / SPAN) * 100).toFixed(2)}%`);
    heads.forEach((el, i) => { const b = el.querySelector(".tm-dt > b"); if (!b) return;
      let p = null; for (const g of runs[i]) { if (g[0] <= t + 1e-6) p = g; else break; }
      b.hidden = !p; if (p) { b.style.left = `${p[0] / SPAN * 100}%`; b.style.top = `${p[2]}px`; b.style.setProperty("--c", LANES[p[1]][1]); } });
    const r = stage.querySelector("#tmDay"), o = stage.querySelector("#tmDate");
    if (r) { r.value = t; r.setAttribute("aria-valuetext", label(t)); o.textContent = label(t); }
  }
  function playing(on) { const b = stage.querySelector("#tmPlay"); if (b) b.textContent = on ? "Pause" : "Play"; }
  function stop() { cancelAnimationFrame(raf); raf = 0; playing(false); }
  function play(from, secs) {
    stop(); if (still) { setDay(SPAN); return; }
    let t = from, last = performance.now(); setDay(t); playing(true);
    const step = (now) => { t = Math.min(SPAN, t + Math.min(.1, Math.max(0, now - last) / 1000) * SPAN / secs); last = now; setDay(t); if (t < SPAN) raf = requestAnimationFrame(step); else stop(); };
    raf = requestAnimationFrame(step);
  }
  const months = () => { const out = []; for (let d = new Date(S0); +d <= S1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) { const x = (+d - S0) / DAY / SPAN * 100; if (x < 94) out.push(`<span style="left:${x.toFixed(2)}%">${d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>`); } return out.join(""); };

  // Nation and age under each name: the sheet first, then goalies-data.js, then the daily job's bios (goalie-moves-data.js)
  const NATION = { CAN: "Canada", USA: "United States", SWE: "Sweden", FIN: "Finland", RUS: "Russia", CZE: "Czechia", SVK: "Slovakia", SUI: "Switzerland", CHE: "Switzerland", GER: "Germany", DEU: "Germany", DEN: "Denmark", DNK: "Denmark", NOR: "Norway", LAT: "Latvia", LVA: "Latvia", BLR: "Belarus", AUT: "Austria", ITA: "Italy", FRA: "France", UKR: "Ukraine", KAZ: "Kazakhstan", SLO: "Slovenia", SVN: "Slovenia", GBR: "Great Britain", NED: "Netherlands", NLD: "Netherlands", POL: "Poland", EST: "Estonia", LTU: "Lithuania", HUN: "Hungary", JPN: "Japan", UZB: "Uzbekistan" };
  const byName = new Map(DATA.goalies.map((g) => [g.name, g]));   // sheet rows without an NHL id
  function bio(r) {
    const id = r.id || mvName.get(`${cur}|${r.name}`), g = byId.get(id) || (!r.id && byName.get(r.name)) || {}, b = ((MV && MV.bios) || {})[id] || [];
    const born = [r.born, g.born, b[0]].find((x) => /^\d{4}-\d\d-\d\d$/.test(x || "")), nat = r.nat || g.nat || b[1] || "";
    let age = "";
    if (born) { const [y, m, d] = born.split("-").map(Number), n = new Date(); age = n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0); }
    return [NATION[nat] || nat, age].filter(Boolean).join(" · ");
  }

  let cur = null;
  function select(c) {
    stop();
    cur = c;
    tiles.forEach((b) => { const on = b.dataset.c === c; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    if (c === "UFA") { ufaView(); if (adv) adv.hidden = true; return; }
    clubView(c); defence(c); play(0, 3.5);
  }

  function clubView(c) {
    const left = (id, n) => { const m = MV && MV.goalies[id || mvName.get(`${c}|${n}`)]; return !!(m && m.now && m.now !== c); };   // the feed lists the goalie with another club today
    const k = TEAMS[c] || {}, d = divOf[c], list = ((T.nhl || {})[c] || []).filter((x) => !left(x.id, x.name)), all = (T.depth[c] || []).filter((r) => !left(r.id, r.name));
    const rest = all.filter((r) => !list.some((x) => (r.id && x.id === r.id) || x.name === r.name));
    const at = (r) => { const m = /\(([^()]*)\)$/.exec(r.now || ""); return lane(m ? m[1] : ""); };
    const row_ = (r, o) => ({ n: r.name, id: r.id, sub: bio(r), ...o });
    const G = {
      "NHL": list.map((x) => row_(x, { gp: (((byId.get(x.id) || {}).seasons || {})[SEASON] || {}).gp || 0 })),
      "AHL / ECHL": ["AHL", "ECHL"].flatMap((L) => rest.filter((r) => r.level === L)).map((r) => row_(r)),
      "Europe": rest.filter((r) => r.level === "Prospects" && at(r) !== 4).map((r) => row_(r)),
      "College / Juniors": rest.filter((r) => r.level === "Prospects" && at(r) === 4).map((r) => row_(r)),
    };
    const aff = affiliates(c);
    let i = 0; runs = [];
    const row = (g, col) => {
      // A signed extension (deal.next) carries the bar on to its own end, with a notch where the current deal stops
      const dl = (T.deals || {})[g.n] || {}, y1 = seasons(dl.ends), nx = dl.next && seasons(dl.next.ends) > y1 ? dl.next : null, y = nx ? seasons(nx.ends) : y1;
      const rep = nx ? "" : (dl.agent || dl.agency || "").replace(/ \(formerly [^)]*\)/, "");   // two prices leave no room for the agent
      const name = g.id && byId.has(g.id) ? `<button type="button" data-id="${g.id}">${esc(g.n)}</button>` : `<b>${esc(g.n)}</b>`;
      const cost = [dl.cap && money(dl.cap), nx && nx.cap && money(nx.cap)].filter(Boolean).join(" → ");
      const tip = `${dl.cap ? money(dl.cap) + " " : ""}to ${dl.ends || nx && nx.starts}${nx ? `, then ${nx.cap ? money(nx.cap) + " " : ""}to ${nx.ends}` : ""}`;
      const bar = y ? `<i class="tm-seg${y >= 4 ? " in" : ""}" style="--w:${(y / NY * 100).toFixed(2)}%;--c:${col};--i:${i++}" title="${esc(tip)}">${nx && y1 ? `<u style="left:${(y1 / y * 100).toFixed(2)}%"></u>` : ""}<span>${cost || esc((nx || dl).ends)}${rep ? `<em> · ${esc(rep)}</em>` : ""}</span></i>`
        : `<span class="tm-nodeal">${dl.cap ? `<b>${money(dl.cap)}</b>` : "No deal listed"}</span>`;
      return `<li><div class="tm-nm">${name}${g.sub ? `<small>${esc(g.sub)}</small>` : ""}</div>${elevator(g)}<div class="tm-track">${bar}</div></li>`;
    };
    stage.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent}`;
    stage.innerHTML = `<div class="tm-head"><div><small>${esc(d.name)}</small><h3>${esc(k.name || c)}</h3></div>
        <dl class="tm-aff">${["AHL", "ECHL"].filter((L) => aff[L]).map((L) => `<div><dt>${L}</dt><dd>${esc(aff[L])}</dd></div>`).join("")}</dl></div>
      ${crewPlate(c, rest.filter((r) => r.level === "EBUG"))}
      <div class="tm-tl"><div class="tm-yrs"><div class="tm-ctl" aria-live="off"><button type="button" id="tmPlay">Play</button><input type="range" id="tmDay" min="0" max="${SPAN}" step="1" value="${SPAN}" aria-label="Date"><span id="tmDate" aria-hidden="true"></span></div><div class="tm-mo" aria-hidden="true"><em>No date</em><div>${months()}</div></div><div class="tm-ys" aria-hidden="true">${Array.from({ length: NY }, (_, j) => `<span>${String(Y0 + j).slice(2)}-${String(Y0 + j + 1).slice(2)}</span>`).join("")}</div></div>
        ${LV.map(([L, col]) => G[L].length ? `<h4><i style="--c:${col}"></i>${L}</h4><ul>${G[L].map((g) => row(g, col)).join("")}</ul>` : "").join("")}</div>`;
  }

  // UFA Watch: affiliate goalies with no NHL contract or prospect rights (Goldy's list); the club tag opens that club
  function ufaView() {
    const u = T.ufa || [];
    stage.style.cssText = "--p:#6b5326;--s:#C9A45C";
    stage.innerHTML = `<div class="tm-head"><div><small>No NHL contract or prospect rights</small><h3>UFA Watch</h3></div></div>
      <div class="tm-ufa">${["AHL", "ECHL"].map((L, j) => { const l = u.filter((x) => x.league === L);
        return l.length ? `<h4><i style="--c:${j ? "var(--t-bio)" : "var(--t-vis)"}"></i>${L}</h4><ul>${l.map((x) => `<li><b>${esc(x.name)}</b><span>${esc(x.team)} · <button type="button" data-c="${esc(x.club)}">${esc(x.club)}</button></span></li>`).join("")}</ul>` : ""; }).join("")}</div>`;
  }

  // Goalie coaches (only roles the club's own staff page confirms this season) and the emergency backup, on a slim plate under the club's name
  const tidy = (t) => (/[a-z]/.test(t) && /[A-Z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The)\b/g, (w) => w.toLowerCase()).replace(/\b(Ahl|Echl|Nhl)\b/g, (w) => w.toUpperCase()));   // some club pages list titles all in capitals or all in lower case
  function crewPlate(c, ebug) {
    const l = (T.staff || {})[c] || [];
    if (!l.length && !ebug.length) return "";
    return `<div class="tm-crew">${(l.length ? `<section><h4><i style="--c:var(--gold)"></i>Team Goaltending Staff</h4><ul>${l.map((p) => `<li><b>${esc(p.name)}</b><span>${esc(tidy(p.title))}${p.level && p.level !== "Org" && !p.title.includes(p.level) ? ` · ${esc(p.level)}` : ""}</span></li>`).join("")}</ul></section>` : "")
      + (ebug.length ? `<section><h4><i style="--c:var(--t-inj)"></i>EBUG</h4><ul>${ebug.map((r) => `<li><b>${esc(r.name)}</b><span>Emergency backup</span></li>`).join("")}</ul></section>` : "")}</div>`;
  }

  // Team defence under the stage (Natural Stat Trick, 5v5, per 60 minutes); lower is better on every measure
  const DF = T.defence || {}, clubs = Object.keys(DF);
  const M = [
    { k: "sa60", h: "Shots against", u: "per 60", w: "fewest", d: 1 },
    { k: "xga60", h: "Expected goals against", u: "per 60", w: "lowest", d: 2 },
    { k: "hdca60", h: "High-danger chances against", u: "per 60", w: "fewest", d: 1 },
    { k: "xgs", h: "Expected goals per shot", u: "shot quality", w: "lowest", d: 3 },
  ];
  clubs.forEach((c) => (DF[c].xgs = DF[c].xga60 / DF[c].sa60));
  const med = (k) => { const v = clubs.map((c) => DF[c][k]).sort((a, b) => a - b), n = v.length; return n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2; };
  const ext = (k) => { const v = clubs.map((c) => DF[c][k]); return [Math.min(...v), Math.max(...v)]; };
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const KIND = {
    ll: ["Shielded", "fewer shots than most clubs allow, and less dangerous ones"],
    hl: ["Kept to the outside", "more shots than most clubs allow, but less dangerous ones"],
    lh: ["Few but dangerous", "fewer shots than most clubs allow, but more dangerous ones"],
    hh: ["Under siege", "more shots than most clubs allow, and more dangerous ones"],
  };
  const kind = (c) => KIND[(DF[c].sa60 > med("sa60") ? "h" : "l") + (DF[c].xgs > med("xgs") ? "h" : "l")];
  function strip(m, c) {
    const [lo, hi] = ext(m.k), W = 300, x = (v) => 8 + (v - lo) / (hi - lo || 1) * (W - 16);
    return `<svg viewBox="0 0 ${W} 26" aria-hidden="true"><line class="tl" x1="8" x2="${W - 8}" y1="13" y2="13"/>
      <line class="md" x1="${x(med(m.k))}" x2="${x(med(m.k))}" y1="4" y2="22"/>
      ${clubs.filter((o) => o !== c).map((o) => `<circle class="o" cx="${x(DF[o][m.k]).toFixed(1)}" cy="13" r="3.4"/>`).join("")}
      <circle class="me" cx="${x(DF[c][m.k]).toFixed(1)}" cy="13" r="7"/></svg>`;
  }
  function scatter(c) {
    const W = 420, H = 310, L = 44, R = 12, Tp = 14, B = 40, pad = (lo, hi, f) => [lo - (hi - lo) * f, hi + (hi - lo) * f];
    const [x0, x1] = pad(...ext("sa60"), 0.08), [y0, y1] = pad(...ext("xgs"), 0.16);   // room for the corner labels
    const px = (v) => L + (v - x0) / (x1 - x0 || 1) * (W - L - R), py = (v) => H - B - (v - y0) / (y1 - y0 || 1) * (H - Tp - B);
    const mx = px(med("sa60")), my = py(med("xgs"));
    const q = (x, y, a, t) => `<text class="q" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Every club's 5v5 shots against per 60 and expected goals per shot. ${esc(c)} is highlighted.">
      <rect class="fr" x="${L}" y="${Tp}" width="${W - L - R}" height="${H - Tp - B}"/>
      <line class="md" x1="${mx}" x2="${mx}" y1="${Tp}" y2="${H - B}"/><line class="md" x1="${L}" x2="${W - R}" y1="${my}" y2="${my}"/>
      ${q(L + 8, H - B - 8, "start", KIND.ll[0])}${q(W - R - 8, H - B - 8, "end", KIND.hl[0])}${q(L + 8, Tp + 16, "start", KIND.lh[0])}${q(W - R - 8, Tp + 16, "end", KIND.hh[0])}
      ${clubs.filter((o) => o !== c).map((o) => `<g class="o" data-c="${o}"><circle cx="${px(DF[o].sa60).toFixed(1)}" cy="${py(DF[o].xgs).toFixed(1)}" r="4.5"/><text x="${(px(DF[o].sa60) + 7).toFixed(1)}" y="${(py(DF[o].xgs) + 3.5).toFixed(1)}">${o}</text></g>`).join("")}
      <g class="me"><circle cx="${px(DF[c].sa60).toFixed(1)}" cy="${py(DF[c].xgs).toFixed(1)}" r="9"/><text x="${(px(DF[c].sa60) + 13).toFixed(1)}" y="${(py(DF[c].xgs) + 4.5).toFixed(1)}">${c}</text></g>
      <text class="ax" x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle">Shots against per 60 → more</text>
      <text class="ax" transform="translate(13 ${(Tp + H - B) / 2}) rotate(-90)" text-anchor="middle">Expected goals per shot → more dangerous</text></svg>`;
  }
  function defence(c) {
    if (!adv || !DF[c]) { if (adv) adv.hidden = true; return; }
    const k = TEAMS[c], d = DF[c], [kn, kt] = kind(c);
    const rank = (m) => 1 + clubs.filter((o) => DF[o][m.k] < d[m.k]).length;
    adv.hidden = false;
    adv.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent}`;
    adv.innerHTML = `<div class="sec-h"><h3>Team defence in front of the goalies</h3><span class="note">${esc(k.name)} · 5v5 · as of ${esc(T.defenceAsOf)} · Data courtesy of <a href="https://www.naturalstattrick.com" target="_blank" rel="noopener noreferrer">Natural Stat Trick</a></span></div>
      <div class="tm-adv-g">
        <div class="panel"><div class="panel-h"><div><h3>Where the club ranks</h3><p>Every club is a dot; the line is the league median. Lower is better on all four.</p></div></div>
          <ul class="tm-strips">${M.map((m) => `<li><div class="tm-sh"><b>${m.h}</b><span>${m.u}</span></div><div class="tm-sv"><strong>${d[m.k].toFixed(m.d)}</strong><span>${ord(rank(m))} ${m.w} of ${clubs.length}</span></div>${strip(m, c)}</li>`).join("")}</ul>
        </div>
        <div class="panel"><div class="panel-h"><div><h3>Defensive support</h3><p>How many shots the goalies face, against how dangerous they are. The dashed lines are the league medians. Click a club to switch.</p></div></div>
          <div class="tm-sc">${scatter(c)}</div>
          <p class="tm-kind"><b>${kn}.</b> At 5v5, the ${esc(k.name)} allow ${kt}.</p>
        </div>
      </div>`;
  }
  adv && adv.addEventListener("click", (e) => { const g = e.target.closest("g.o[data-c]"); if (g) select(g.dataset.c); });
  grid.addEventListener("click", (e) => { const b = e.target.closest(".tm-t"); if (b) select(b.dataset.c); });
  stage.addEventListener("click", (e) => {
    const u = e.target.closest("button[data-c]"); if (u) { select(u.dataset.c); stage.scrollIntoView({ behavior: "smooth", block: "nearest" }); return; }
    const p = e.target.closest("button[data-id]"); if (p) openGoalie(+p.dataset.id);
  });
  stage.addEventListener("click", (e) => { if (!e.target.closest("#tmPlay")) return;
    if (raf) { stop(); return; } const t = +stage.querySelector("#tmDay").value; play(t >= SPAN ? 0 : t, 9); });
  stage.addEventListener("input", (e) => { if (e.target.id === "tmDay") { stop(); setDay(+e.target.value); } });
  select(CLUBS[0]);
})();
