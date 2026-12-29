/* NHL Depth Charts (Team Dossiers 2026-12-22 to 2026-12-25) on goalies.html. Layout "B Contract Timeline" (Goldy, 2026-12-22). The 32 clubs sit in one strip in alphabetical
   order as slanted tiles in their team colours (abbreviations, never logos), plus gold Goalie Moves (goalie-wire.js), Injury Tracker (goalie-out.js) and UFA Watch tiles. Clicking a club opens one
   frame: its name, division and AHL and ECHL affiliates, then a row per goalie grouped NHL (with a numbered sweater, the EBUG last), AHL and ECHL (apart again since Goldy, 2026-12-29), and just the names of the prospects in Europe and College / Juniors
   (North America only; European juniors count as Europe); every name opens the goalie sidebar (goalie-drawer.js). Between name and contract sits the
   Elevator: this season's games, on one line per league the goalie has played in. Each contract is drawn across the seasons to the one it ends in, cap hit and agent at
   its end. Under the club's name: a slim plate with its goaltending staff. Below the frame: Workload Forensics (workload-forensics.js), then its 5v5 Team Defense from Natural Stat Trick, with the
   club's own scoring heat map (NHL play-by-play) underneath in the same frame.
   Who is on which club, and in what order, is Goldy's depth sheet (NHL_TEAMS.nhl and .depth in nhl-teams-data.js, built by
   build_nhl_teams.py, owned by the NHL DataViz thread). Reuses the page's $, esc, DATA, byId and openGoalie. */
(async () => {
  const T = window.NHL_TEAMS;
  let wire = null, road = null, work = null, frames = [];   // the goal light frames round the dossier and Team Defense
  const grid = $("#tmGrid"), stage = $("#tmStage"), adv = $("#tmAdv");
  if (!T || !grid || !stage) return;
  let TEAMS, NUMS = {};
  const read = async (f) => (await fetch(f)).json();
  try { [{ teams: TEAMS }, { numbers: NUMS }] = await Promise.all([read("team-colours.json"), read("data/depth/goalie-numbers.json").catch(() => ({ numbers: {} }))]); } catch { return; }
  const SEASON = "2026-27", Y0 = +SEASON.slice(0, 4), NY = 8;
  const divOf = {}; T.divisions.forEach((d) => d.teams.forEach((c) => (divOf[c] = d)));
  const CLUBS = Object.keys(divOf).sort();


  // The strip: 32 clubs A to Z, then Goalie Moves, Injury Tracker and UFA Watch
  const sheet = T.sheet || {};
  grid.innerHTML = CLUBS.map((c) => { const k = TEAMS[c] || {}; return `<button type="button" class="tm-t" data-c="${c}" style="--p:${k.primary};--s:${k.secondary};--a:${k.accent}" aria-label="${esc(k.name || c)}" aria-pressed="false"><span>${c}</span></button>`; }).join("")
    + (window.GOALIE_WIRE ? `<button type="button" class="tm-t tm-ufa-t" data-c="MOVES" aria-pressed="false"><span>Goalie<br>Moves</span></button>` : "")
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
  const money = (v) => (v >= 1e6 ? `$${+(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1e3)}K`);
  const seasons = (ends) => { const m = /^(\d{4})/.exec(ends || ""); return m ? Math.min(NY, Math.max(1, +m[1] - Y0 + 1)) : 0; };
  const LV = [["NHL", "var(--t-dev)"], ["AHL", "var(--t-vis)"], ["ECHL", "var(--t-bio)"], ["Europe", "var(--t-psy)"], ["College / Juniors", "var(--t-phy)"]];

  // The Elevator (Goldy, 2026-12-22): this season's games on five league lanes, one dot per game. NHL dates come from the shot data
  // (goal-map-data.js). Other leagues come from the daily log (goalie-moves-data.js, which may not exist yet): games before the
  // log began have no date, so only their league's line shows (Goldy, 2026-12-24); later ones sit between the two pulls that caught them.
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
    const end = S.dated[S.dated.length - 1];
    runs.push(S.dated.map((x) => [x.d, x.l, LY(x.l)]));
    return `<div class="tm-el" style="height:${H}px" role="img" aria-label="Games this season: ${LANES.map(([L], l) => (n[l] ? `${L} ${n[l]}` : "")).filter(Boolean).join(", ")}${end ? `. Last dated game ${label(end.d)}` : ""}">
      ${used.map((l) => `<u class="lit" style="top:${LY(l)}px;--c:${LANES[l][1]}" title="${LANES[l][0]}: ${n[l]} game${n[l] === 1 ? "" : "s"}"></u>`).join("")}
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
    const r = stage.querySelector("#tmDay");
    if (r) { r.value = t; r.setAttribute("aria-valuetext", label(t)); }
  }
  function playing(on) { const b = stage.querySelector("#tmPlay"); if (b) b.textContent = on ? "Pause" : "Play"; }
  function stop() { cancelAnimationFrame(raf); raf = 0; playing(false); }
  function play(from, secs) {
    stop(); if (still) { setDay(SPAN); return; }
    let t = from, last = performance.now(); setDay(t); playing(true);
    const step = (now) => { t = Math.min(SPAN, t + Math.min(.1, Math.max(0, now - last) / 1000) * SPAN / secs); last = now; setDay(t); if (t < SPAN) raf = requestAnimationFrame(step); else stop(); };
    raf = requestAnimationFrame(step);
  }
  const dated = (g) => season(g.id || mvName.get(`${cur}|${g.n}`), 0).dated.length > 0;
  const months = () => { const out = []; for (let d = new Date(S0); +d <= S1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) { const x = (+d - S0) / DAY / SPAN * 100; if (x < 94 && !(out.length === 0 && d.getUTCDate() > 20)) out.push(`<span style="left:${x.toFixed(2)}%">${d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>`); } return out.join(""); };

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
  function sweater(c, id, no) {
    const k = TEAMS[c], n = no || (((MV && MV.bios) || {})[id] || [])[2] || NUMS[id] || "", light = lum(k.primary) > .3, ink = light ? k.secondary : "#fff", trim = k.secondary, u = `tmJ${uid++}`;
    return `<svg class="tm-jy" viewBox="0 0 60 46" role="img" aria-label="${n ? `Number ${n}` : "Sweater"}"><defs><clipPath id="${u}"><path d="${BODY}"/></clipPath><linearGradient id="${u}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset=".62" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>
      <g clip-path="url(#${u})"><path d="${BODY}" fill="${k.primary}"/><path d="${BANDS}" fill="none" stroke="#fff" stroke-width="5.4"/><path d="${BANDS}" fill="none" stroke="${trim.toUpperCase() === "#FFFFFF" ? k.primary : trim}" stroke-width="2.6"/><path d="${BODY}" fill="url(#${u}g)"/></g>
      <path class="ol" d="${BODY}"/><path d="M22.5 4.5Q30 8.5 37.5 4.5" fill="none" stroke="${trim.toUpperCase() === "#000000" ? "#fff" : trim}" stroke-width="1.8" stroke-linecap="round"/>
      ${n ? `<text x="30" y="30" text-anchor="middle" fill="${ink}" stroke="${light || lum(trim) > .25 ? "none" : trim}">${n}</text>` : ""}</svg>`;
  }

  // The club's NHL, AHL and ECHL goalies in the sheet's order, without anyone the feed lists with another club today
  function clubRows(c) {
    const here = (r) => { const m = MV && MV.goalies[r.id || mvName.get(`${c}|${r.name}`)]; return !(m && m.now && m.now !== c); };
    const top = ((T.nhl || {})[c] || []).filter(here).map((r) => ({ L: "NHL", id: r.id, name: r.name }));
    return [...top, ...(T.depth[c] || []).filter((r) => (r.level === "AHL" || r.level === "ECHL") && here(r) && !top.some((x) => (r.id && x.id === r.id) || x.name === r.name)).map((r) => ({ L: r.level, id: r.id, name: r.name }))];
  }

  let cur = null;
  function select(c) {
    stop();
    cur = c;
    tiles.forEach((b) => { const on = b.dataset.c === c; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    frames.forEach((f) => f.light(c));
    if (wire) wire.stop();
    if (work && !divOf[c]) work.hide();
    if (c === "MOVES") { wire.open(); if (adv) adv.hidden = true; return; }
    if (c === "OUT") { road.open(); if (adv) adv.hidden = true; return; }
    if (c === "UFA") { ufaView(); if (adv) adv.hidden = true; return; }
    clubView(c); if (work) work.open(c); defence(c); play(0, 3.5);
  }

  function clubView(c) {
    const left = (id, n) => { const m = MV && MV.goalies[id || mvName.get(`${c}|${n}`)]; return !!(m && m.now && m.now !== c); };   // the feed lists the goalie with another club today
    const k = TEAMS[c] || {}, d = divOf[c], list = ((T.nhl || {})[c] || []).filter((x) => !left(x.id, x.name)), all = (T.depth[c] || []).filter((r) => !left(r.id, r.name));
    const rest = all.filter((r) => !list.some((x) => (r.id && x.id === r.id) || x.name === r.name));
    const at = (r) => { const m = /\(([^()]*)\)$/.exec(r.now || ""); return lane(m ? m[1] : ""); };
    const row_ = (r, o) => { const who = person(r, c); return { n: r.name, id: r.id, who, w: people.push(who) - 1, ...o }; };
    people = [];
    const G = {
      "NHL": list.map((x) => row_(x, { gp: (((byId.get(x.id) || {}).seasons || {})[SEASON] || {}).gp || 0 })),
      "AHL": rest.filter((r) => r.level === "AHL").map((r) => row_(r)),
      "ECHL": rest.filter((r) => r.level === "ECHL").map((r) => row_(r)),
      "Europe": rest.filter((r) => r.level === "Prospects" && at(r) !== 4).map((r) => row_(r)),
      "College / Juniors": rest.filter((r) => r.level === "Prospects" && at(r) === 4).map((r) => row_(r)),
    };
    // The emergency backup closes the NHL list, always in 00 (Goldy, 2026-12-24)
    const ebugs = rest.filter((r) => r.level === "EBUG").map((r) => `<li class="ebug"><div class="tm-nm">${sweater(c, 0, "00")}${r.ebug ? `<button type="button" data-w="${people.push(person(r, c)) - 1}">${esc(r.name)}</button>` : `<b>${esc(r.name)}</b>`}<span>EBUG</span></div></li>`).join("");
    const aff = affiliates(c), pros = LV.slice(3).filter(([L]) => G[L].length);   // prospects are names only: no dated games or deals to draw (Goldy, 2026-12-24)
    let i = 0; runs = [];
    // The contract side runs to 2030-31, or as far as the club's longest deal
    const far = [...G.NHL, ...G.AHL, ...G.ECHL].reduce((m, g) => { const x = (T.deals || {})[g.n] || {}; return Math.max(m, seasons(x.ends), seasons((x.next || {}).ends)); }, 5);
    const row = (g, col) => {
      // A signed extension (deal.next) carries the bar on to its own end, with a notch where the current deal stops
      const dl = (T.deals || {})[g.n] || {}, y1 = seasons(dl.ends), nx = dl.next && seasons(dl.next.ends) > y1 ? dl.next : null, y = nx ? seasons(nx.ends) : y1;
      const rep = nx ? "" : (dl.agent || dl.agency || "").replace(/ \(formerly [^)]*\)/, "");   // two prices leave no room for the agent
      const name = `<button type="button" data-w="${g.w}">${esc(g.n)}</button>`;
      const cost = [dl.cap && money(dl.cap), nx && nx.cap && money(nx.cap)].filter(Boolean).join(" → ");
      const tip = `${dl.cap ? money(dl.cap) + " " : ""}to ${dl.ends || nx && nx.starts}${nx ? `, then ${nx.cap ? money(nx.cap) + " " : ""}to ${nx.ends}` : ""}`;
      const bar = y ? `<i class="tm-seg${y / far >= .5 ? " in" : ""}" style="--w:${(y / far * 100).toFixed(2)}%;--r:${(far / y - 1).toFixed(3)};--c:${col};--i:${i++}" title="${esc(tip)}">${nx && y1 ? `<u style="left:${(y1 / y * 100).toFixed(2)}%"></u>` : ""}<span>${cost || esc((nx || dl).ends)}${rep ? `<em> · ${esc(rep)}</em>` : ""}</span></i>`
        : `<span class="tm-nodeal">${dl.cap ? `<b>${money(dl.cap)}</b>` : "No deal listed"}</span>`;
      return `<li${g.gp == null && !dated(g) ? ` class="slim"` : ""}><div class="tm-nm">${g.gp == null ? "" : sweater(c, g.who.id)}${name}</div>${elevator(g)}<div class="tm-track">${bar}</div></li>`;
    };
    stage.style.cssText = `--p:${k.primary};--s:${k.secondary};--a:${k.accent};--ny:${far}`;
    stage.innerHTML = `<div class="tm-head"><div><small>${esc(d.name)}</small><h3>${esc(k.name || c)}</h3></div>
        ${aff.AHL || aff.ECHL ? `<div class="tm-affs"><small>Affiliates</small>` : "<div>"}<dl class="tm-aff">${["AHL", "ECHL"].filter((L) => aff[L]).map((L) => `<div><dt>${L}</dt><dd>${esc(aff[L])}${((T.affiliateCoaches || {})[c]?.[L] || []).map((p) => `<small>${esc(p.name)}, ${esc(tidy(p.title))}</small>`).join("")}</dd></div>`).join("")}</dl></div></div>
      ${crewPlate(c)}
      <div class="tm-tl"><div class="tm-yrs"><div class="tm-ctl" aria-live="off"><button type="button" id="tmPlay">Play</button><input type="range" id="tmDay" min="0" max="${SPAN}" step="1" value="${SPAN}" aria-label="Date"></div><div class="tm-mo" aria-hidden="true"><div>${months()}</div></div><div class="tm-ys" aria-hidden="true">${Array.from({ length: far }, (_, j) => `<span>${String(Y0 + j).slice(2)}-${String(Y0 + j + 1).slice(2)}</span>`).join("")}</div></div>
        ${LV.slice(0, 3).map(([L, col]) => G[L].length ? `<h4><i style="--c:${col}"></i>${L}</h4><ul>${G[L].map((g) => row(g, col)).join("")}${L === "NHL" ? ebugs : ""}</ul>` : "").join("")}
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
    const el = adv.querySelector("#tmHeat"); if (!el) return;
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
    el.innerHTML = `<div class="tm-hh"><h4>Scoring Heat Map</h4><div class="tm-hs">${seg(HV, hm.view, "view", "Show")}${seg(HS, hm.str, "str", "Strength")}</div></div>
      <div class="tm-hg"><div>${key}<div class="rink">${gmMap(hm.cells)}</div></div>
        <div class="tm-hr"><dl class="tm-hk"><div><dt>Goals against</dt><dd>${goals.length}</dd></div><div><dt>Shots on goal</dt><dd>${shots.length.toLocaleString()}</dd></div>
          <div><dt>Save %</dt><dd>${fmtSv(svp)}</dd><small>League ${fmtSv(lsv)}</small></div><div><dt>Goals within 20 ft</dt><dd>${pct(near(goals))}</dd><small>League ${pct(near(lgG))}</small></div></dl>
          <h5>Where the goals come from <span><i></i>${c}<i class="lg"></i>League</span></h5>
          <ul class="tm-ha">${areas.map((z) => `<li><span>${esc(z.n)}</span><em><s style="left:${at(Math.min(z.a, z.b))}%;width:${at(Math.abs(z.a - z.b))}%"></s><u style="left:${at(z.b)}%"></u><i style="left:${at(z.a)}%"></i></em><b>${pct(z.a)}</b><small>${pct(z.b)}</small></li>`).join("")}</ul>
          <p class="tm-hn">${hm.view === "sv" ? "On the map, blue saves more than the league from that spot and coral saves fewer. " : ""}NHL play-by-play, ${day(GOALS.from)} to ${day(GOALS.to)}.</p></div></div>`;
    onlyType(el);
  }
  if (GOALS && adv) {
    adv.addEventListener("click", (e) => { const b = e.target.closest("button[data-hm]"); if (!b) return; const k = b.dataset.hm, v = b.dataset.v;
      hm[k] = v; heatMap(hm.c); adv.querySelector(`button[data-hm="${k}"][data-v="${v}"]`).focus(); });
    adv.addEventListener("click", (e) => { const b = e.target.closest("button[data-ht]"); if (!b) return;
      hm.type = hm.type === b.dataset.ht ? null : b.dataset.ht; onlyType(adv.querySelector("#tmHeat")); });
    adv.addEventListener("mousemove", (e) => { if (e.target.closest("#tmHeat .rink")) gmHover(e, hm.cells); else if (e.target.closest("#tmHeat")) hideTip(); });
    adv.addEventListener("mouseleave", hideTip);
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
        ${GOALS ? `<section class="tm-hm" id="tmHeat"></section>` : ""}
      </div>`;
    heatMap(c);
    if (was.length && adv.animate && !matchMedia("(prefers-reduced-motion:reduce)").matches) adv.querySelectorAll("g.me").forEach((g, i) => { if (!was[i]) return;
      g.animate([{ transform: `translate(${was[i][0] - g.dataset.x}px,${was[i][1] - g.dataset.y}px)` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }); });
  }
  adv && adv.addEventListener("click", (e) => { const g = e.target.closest(".o[data-c]"); if (g) select(g.dataset.c); });
  grid.addEventListener("click", (e) => { const b = e.target.closest(".tm-t"); if (b) select(b.dataset.c); });
  stage.addEventListener("click", (e) => {
    const u = e.target.closest("button[data-c]"); if (u) { select(u.dataset.c); stage.scrollIntoView({ behavior: "smooth", block: "nearest" }); return; }
    const p = e.target.closest("button[data-w]"); if (p) { const w = people[+p.dataset.w]; openGoalie(w.id, w); }
  });
  stage.addEventListener("click", (e) => { if (!e.target.closest("#tmPlay")) return;
    if (raf) { stop(); return; } const t = +stage.querySelector("#tmDay").value; play(t >= SPAN ? 0 : t, 9); });
  stage.addEventListener("input", (e) => { if (e.target.id === "tmDay") { stop(); setDay(+e.target.value); } });
  frames = [GRP_LAMP(stage.parentElement, { over: () => grid.querySelector(".tm-t.on") })];
  if (adv) frames.push(GRP_LAMP(adv.parentElement, { lamp: false }));
  // Goalie Moves (Goldy, 2026-12-28) opens first: every club's call-ups and assignments; goalie-wire.js
  const views = { teams: TEAMS, body: BODY, bands: BANDS, lum, number: (id) => (((MV && MV.bios) || {})[id] || [])[2] || NUMS[id] || "",
    open: (id, name, club) => { const r = [...(T.depth[club] || []), ...((T.nhl || {})[club] || [])].find((x) => (id && x.id === id) || x.name === name) || { id, name }, w = person(r, club); openGoalie(w.id, w); } };
  wire = window.GOALIE_WIRE ? GRP_WIRE(stage, views) : null;
  road = window.GOALIE_OUT ? GRP_OUT(stage, views) : null;   // Injury Tracker (Goldy, 2026-12-28): who is out and when they are expected back
  // Workload Forensics (Goldy, 2026-12-29), above Team Defense: the same NHL, AHL and ECHL goalies as the chart; workload-forensics.js
  const workEl = $("#tmWork");
  if (window.WORKLOAD && workEl) {
    frames.splice(1, 0, GRP_LAMP(workEl.parentElement, { lamp: false }));
    work = GRP_WORK(workEl, { ...views, sweater, team: (c) => TEAMS[c], rows: (c) => clubRows(c).map((r) => ({ ...r, id: r.id || mvName.get(`${c}|${r.name}`) || 0 })) });
  }
  select(wire ? "MOVES" : CLUBS[0]);
})();
