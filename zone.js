/* NHL Goalie Zone, the full-screen page (nhl/index.html; Goldy, 2026-12-30): "The Feed", a broadcast from a rendered arena, with a camera button
   to "Overhead" and a grid button for every game at once.
   Reads the NHL's live feed through our own relay (live-relay/worker.js on Cloudflare), with live-read.js for the shots and expected goals.
   If the feed is down the relay's backup (PuckAPI) still gives saves and goals against. The arena and frame are zone-rink.js, the look is zone.css, the jerseys goalie-jersey.js.
   The address keeps the game and the day on screen: /nhl/?date=2026-12-29#2026020640; #replay starts the latest night again. */
(async () => {
  const HERE = document.currentScript.src, RELAY = "https://live-goalie-zone.goalieresearch.workers.dev", SCALE = (window.IMPACT || {}).scale || 1, HUGE = .2, calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const q = (s, e = document) => e.querySelector(s), h = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  const json = (f) => fetch(new URL(f, HERE)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), read = async (p) => { const r = await fetch(RELAY + p, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const root = q("#zone"), set = (e, html) => { if (e.was !== html) { e.innerHTML = html; e.was = html; return true; } };
  const LG = window.ZONE_LEAGUE;   // another league than the NHL, with its own reader (zone-leagues.js); null on the NHL
  let model, TEAMS, NUMS, YEAR = {};
  try { [model, { teams: TEAMS }, { numbers: NUMS }] = await Promise.all([json("data/impact/xg-trees.json"), json("team-colours.json"), json("data/depth/goalie-numbers.json").catch(() => ({ numbers: {} }))]); if (LG && LG.schedule) YEAR = await json(LG.schedule).catch(() => ({})); }
  catch (e) { q("#znState").textContent = "The page didn't load fully. Reload to try again."; return; }
  if (LG) TEAMS = Object.fromEntries(Object.entries(LG.clubs).map(([k, [name, primary, secondary]]) => [k, { name, primary, secondary }]));
  const M = LG ? { ...GRP_SKIN.metal, ...Object.fromEntries(Object.entries(LG.clubs).map(([k, c]) => [k, [c[3], c[3] === c[2] ? c[1] : c[2]]])) } : GRP_SKIN.metal, col = (t) => (M[t] || M.UFA)[0], paint = (t) => M[t] || M.UFA, BIOS = (window.GOALIE_MOVES || {}).bios || {}, byId = new Map(((window.GOALIE_DATA || {}).goalies || []).map((g) => [g.id, g]));
  const number = (id) => (BIOS[id] || [])[2] || NUMS[id] || "", kit = (t) => TEAMS[t] || { primary: "#33444a", secondary: "#ffffff" }, short = (n) => GRP_JERSEY.short(n, N.flatMap((g) => g.all.map((x) => x.name)));   // OETTINGER: last names in capitals everywhere (Goldy, 2026-12-31), with an initial only when a goalie tonight shares it
  const drawn = new Map(), big = (g, slot) => { const k = [slot, g.team, g.no, g.name].join("|"); if (!drawn.has(k)) drawn.set(k, GRP_JERSEY.jersey(kit(g.team), g.no, g.name)); return drawn.get(k); };   // one drawing per goalie and place: a copy would lose its shape when the first is hidden

  let games = [], day = "", when = 0, fails = 0, spare = false, timer = 0, busy = false, re = null, off = null;   // re: Replay the Night; off: another day, picked on the calendar
  let on = +location.hash.slice(1) || 0, one = 0, tv = false, tvAt = 0, over = false, clean = true, picked = null;   // clean: the Clean view, All Games without rinks, which opens first (Goldy, 2026-12-30); on: the game open (0 = All Games); one: the goalie up close; over: the Overhead camera; picked: the shot whose card is open
  const plays = new Map(), had = new Map(), had2 = new Map();   // plays: each game's last read; had, had2: shots and score already shown
  const sg = (v) => (v == null ? "–" : (v >= .05 ? "+" : v <= -.05 ? "−" : "") + Math.abs(v).toFixed(1)), tone = (v) => (v == null ? "" : v >= .05 ? "pos" : v <= -.05 ? "neg" : ""), pct = (sv, sa) => (sa ? (sv / sa).toFixed(3).replace(/^0/, "") : "–"), chance = (x) => Math.round(x.xg * 100) + "%", feet = (x) => Math.round(x.ft ?? Math.hypot(89 - x.x, x.y));
  const ON = (g) => g.state === "LIVE" || g.state === "CRIT", DONE = (g) => g.state === "FINAL" || g.state === "OFF", clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  // a start, in the viewer's own time. Another league's game can fall on another date here than there (Sydney is up to 11 hours ahead of Sweden): then the weekday goes with it
  const other = (iso) => { const d = new Date(iso); return LG && d.toLocaleDateString("en-CA") !== d.toLocaleDateString("en-CA", { timeZone: LG.zone }) ? d.toLocaleDateString("en-US", { weekday: "short" }) : ""; }, kick = (iso) => `${other(iso)} ${clock(iso)}`.trim();
  const status = (g) => DONE(g) ? `Final${g.last === "OT" ? ", OT" : g.last === "SO" ? ", SO" : ""}` : !ON(g) ? kick(g.start) : g.type === "SO" ? "Shootout" : `${g.break ? "End of " : ""}${g.type === "OT" ? "OT" : ["", "1st", "2nd", "3rd"][g.period] || "OT"}${g.break || !g.clock ? "" : ` ${g.clock.replace(/^0/, "")}`}`;
  const at = (x) => { const t = x.s - (x.p - 1) * 1200; return `${["", "1st", "2nd", "3rd"][x.p] || "OT"} ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

  const BELL = LG ? null : window.GOALIE_ALERTS, FIRSTS = window.GOALIE_FIRSTS || {};   // which moments are worth an alert: goalie-alerts.js

  const FACES = !LG, blank = new Set(); root.toggleAttribute("data-faces", FACES); const BOX = FACES && (new URLSearchParams(location.search).get("bar") || "1"); if (BOX) root.dataset.box = BOX;   // the one switch for the headshots and the scroller: false brings the jerseys and the Latest list back
  // the goalies' own NHL headshots, everywhere but the Depth Charts and the Radar (Goldy, 2027-01-01); the NHL only. They stay on the NHL's own server. No picture (a call-up, an emergency goalie, a goalie new to the club, nobody named yet): the jersey, as before
  const mug = (g, iso = (N[0] || { g: {} }).g.start) => { const d = new Date(iso || Date.now()), y = d.getUTCFullYear() - (d.getUTCMonth() < 7); return FACES ? GRP_JERSEY.mug(`${y}${y + 1}`, g.team, g.id) : ""; }, worn_ = new Map();
  const head = (g, slot) => { const src = mug(g); if (!src || blank.has(src)) return big(g, slot); worn_.set(src + slot, () => big(g, slot)); return `<img class="hs" data-slot="${slot}" src="${src}" alt="${h(g.name)}" referrerpolicy="no-referrer">`; };

  /* ---------- reading ---------- */
  const ready = (r, id) => { r.shots.forEach((s, i) => { s.key = `${id}-${s.s}-${s.g}-${i}`; s.game = id; if (s.x != null && !LG) s.xg = LIVE_READ.xg(s, model) * SCALE; }); return r; };
  // a new day has come
  const turnTo = (now) => {
    if (!day || day === now) return;
    if (off && off.date === now) { off = null; keepAddress(); }
    else if (!off && on && !tv) { off = { date: day, games: games.map((g) => ({ ...g, read: plays.get(g.id) })) }; keepAddress(); }   // someone is reading one of last night's games: leave it open, on its own day
    else if (!off) clear();
  };
  async function poll() {
    if (busy || re) return; busy = true; clearTimeout(timer);
    try {
      if (LG) await league(); else {
      const j = await read("/score");
      const game = (g) => ({ id: g.id, state: g.gameState, start: g.startTimeUTC, away: g.awayTeam.abbrev, home: g.homeTeam.abbrev, as: g.awayTeam.score || 0, hs: g.homeTeam.score || 0, shots: (g.awayTeam.sog || 0) + (g.homeTeam.sog || 0),
        period: g.period || (g.periodDescriptor || {}).number, type: (g.periodDescriptor || {}).periodType, clock: (g.clock || {}).timeRemaining, break: (g.clock || {}).inIntermission, last: (g.gameOutcome || {}).lastPeriodType, sit: g.situation, threeMinRecap: g.threeMinRecap, condensedGame: g.condensedGame });
      let now = j.currentDate, list = (j.games || []).filter((g) => g.gameType !== 1 && TEAMS[g.awayTeam.abbrev] && TEAMS[g.homeTeam.abbrev]).map(game);
      // the NHL's feed stays on last night until about midday, so from 8:00 AM Eastern the new day's games come from the schedule, and any that have started are read one by one
      const turned = hockeyDay(); if (now < turned && !list.some(ON) && turned <= ENDS[ENDS.length - 1]) {
        if (list.every(DONE)) DAYS[now] = list.map((g) => [g.id, g.away, g.home, g.start, g.as, g.hs, g.last]);   // last night's finals, before the daily job has them
        list = await Promise.all((DAYS[turned] || []).filter((g) => TEAMS[g[1]] && TEAMS[g[2]]).map(async ([id, away, home, start]) => { const g = { id, state: "FUT", start, away, home, as: 0, hs: 0, shots: 0 }; return Date.parse(start) > Date.now() ? g : read(`/game/${id}`).then(game).catch(() => games.find((x) => x.id === id) || g); })); now = turned;
      }
      turnTo(now);
      day = now; games = list;
      for (const id of [...plays.keys()]) if (!games.some((g) => g.id === id)) plays.delete(id);
      // a game is read again only when its shots, score or state have moved, or its plays are behind its shot count
      await Promise.all(games.filter((g) => ON(g) || DONE(g)).map(async (g) => {
        const sig = [g.state, g.shots, g.as, g.hs, g.period].join(), was = plays.get(g.id);
        if (was && was.sig === sig && (was.shots.length >= g.shots || ++was.tries > 4) && !(was.shots.some((s) => s.goal && !s.clip) && ++was.wait < 160 && was.wait % 4 === 0)) return;   // the NHL adds a goal's video a few minutes later, so look again now and then
        const p = await read(`/game/${g.id}`); plays.set(g.id, { ...ready(LIVE_READ.game(p), g.id), bell: BELL && BELL.plays(p, FIRSTS), sig, tries: was && was.sig === sig ? was.tries : 0, wait: was ? was.wait : 0 });
      }));
      }
      fails = 0; spare = false; when = Date.now();
    } catch (e) { fails++; if (!LG && fails > 1 && games.length) await second(); }
    busy = false; draw(); next();
  }
  // another league: its day, then every game that is on or done. A finished game is read once
  async function league() {
    const t = await LG.night(read); turnTo(t.day); const old = new Map(games.map((g) => [g.id, g]));
    const list = await Promise.all(t.games.map(async (g) => { const was = old.get(g.id); if (was && DONE(was) && plays.has(g.id)) return was; if (!ON(g) && !DONE(g)) return g; try { const x = await LG.game(read, g); plays.set(g.id, ready(x.r, g.id)); return { ...g, ...x.g }; } catch (e) { return was || g; } }));
    Object.entries(t.days || {}).forEach(([d, l]) => { DAYS[d] = l.map((g) => [g.id, g.away, g.home, g.start, ...(DONE(g) ? [g.as, g.hs, g.last] : [])]); });   // fresher than the daily file
    day = t.day; games = list; for (const id of [...plays.keys()]) if (!games.some((g) => g.id === id)) plays.delete(id);
  }
  // the backup: saves and goals against only
  async function second() {
    try {
      const ids = games.filter((g) => !DONE(g) && Date.parse(g.start) < Date.now()).map((g) => g.id);
      for (let i = 0; i < ids.length; i += 7) for (const b of (await read(`/backup/${ids.slice(i, i + 7).join()}`)).games) {
        const g = games.find((x) => x.id === b.id); if (!g) continue;
        g.state = b.state; g.as = b.away[1]; g.hs = b.home[1]; if (b.period) g.period = b.period; g.clock = "";
        const r = plays.get(g.id) || { goalies: {}, shots: [], goals: [] }; r.sig = ""; r.spare = b.goalies; plays.set(g.id, r);
      }
      spare = true; when = Date.now();
    } catch (e) { /* keep what is on screen; the next read tries again */ }
  }
  function next() {
    clearTimeout(timer); if (document.hidden || re) return;
    const soon = games.some((g) => !DONE(g) && Date.parse(g.start) - Date.now() < 6e5);
    timer = setTimeout(poll, Math.min(12e4, (games.some(ON) ? 15e3 : soon ? 3e4 : 3e5) * (fails ? 2 : 1), 361e4 - Date.now() % 36e5));   // and just after every hour, so a new day shows on time
  }

  /* ---------- the numbers ---------- */
  const start = (g, i) => { const p = (((window.STARTERS || {}).games || {})[g.id] || [])[i]; return p ? { id: p[0], name: p[1], sure: p[2] } : null; };
  // a game with its two goalies in net now (a, b), everyone who has played (all) and every shot with a spot on the ice
  function look(g) {
    const r = re || off ? g.read || { goalies: {}, shots: [], goals: [] } : plays.get(g.id) || { goalies: {}, shots: [], goals: [] }, by = new Map(); r.shots.forEach((s) => { if (!by.has(s.g)) by.set(s.g, []); by.get(s.g).push(s); });
    const goalie = (id, s, team) => { const xs = s.filter((x) => x.x != null), x = xs.some((z) => z.xg != null) ? sum(xs, (z) => z.xg) : null, ga = sum(s, (z) => z.goal), p = r.goalies[id] || {}; let run = 0; for (let i = s.length; i-- && !s[i].goal;) run++;
      return { id, name: p.name || (byId.get(id) || {}).name || "", no: p.no || number(id), team, s, sa: s.length, ga, sv: s.length - ga, x, up: x != null ? x - sum(xs, (z) => z.goal) : null, run, g }; };
    let all = [...by].map(([id, s]) => goalie(id, s, s[0].home ? g.home : g.away));
    if (!re && !off && spare && r.spare) all = r.spare.map((b) => ({ ...goalie(b.id, [], b.team), name: b.name, sa: b.saves + b.ga, sv: b.saves, ga: b.ga, x: null, run: null }));
    const side = (home) => { const s = r.shots.filter((x) => x.home === home).pop(), team = home ? g.home : g.away, me = s && all.find((x) => x.id === s.g) || all.filter((x) => x.team === team).pop(); if (me) return me; const p = start(g, home); return p ? goalie(p.id, [], team).name ? goalie(p.id, [], team) : { ...goalie(p.id, [], team), name: p.name } : { ...goalie(0, [], team), name: "" }; };
    return { g, id: g.id, away: g.away, home: g.home, a: side(0), b: side(1), all, shots: r.shots.filter((x) => x.x != null), goalies: r.goalies };
  }
  // how much is going on: live, late and close games first
  const heat = (n) => (ON(n.g) ? 100 : 0) + (DONE(n.g) ? 0 : (n.g.period || 0) * 6) - Math.abs(n.g.as - n.g.hs) * 5 + n.shots.length / 10;

  /* ---------- drawing ---------- */
  const A = ZONE_ARENA, feed = A.ice(q("#znFeed .ice"), "feed", { calm }), cams = ["a", "b"].map((k) => A.ice(q(`#znOver .${k} .ice`), "over", { calm })), tiles = new Map();
  const NEUTRAL = "#8fdcea", ICE = "#b9ccd4", tones = (n) => ZONE_ARENA.tones(paint(n.away), paint(n.home)), side = (x) => (x.home ? 1 : 0), view = (x) => (over ? cams[side(x)] : feed);
  const gm = (n, i) => { const g = n.g, off = !ON(g) && !DONE(g); return `<button type="button" class="zn-g${ON(g) ? " live" : ""}" data-g="${n.id}" aria-pressed="${n.id === on}" style="--a:${col(n.away)};--b:${col(n.home)};--i:${i}"><span>${n.away}</span><b>${off ? "" : g.as}</b><span>${n.home}</span><b>${off ? "" : g.hs}</b><em>${status(g).replace(/,? /, "<br>").replace(/^End<br>of /, "End<br>")}</em></button>`; };
  // each goalie's night: one tick a shot, taller for a better chance. The goals are buttons
  const line = (x) => { const now = Math.max(0, ...N.find((n) => n.id === x.g.id).shots.map((s) => s.s)), e = Math.max(3600, now + 1), goals = x.s.filter((s) => s.goal && s.x != null); return `<div class="tl"><svg viewBox="0 0 480 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 29.5H480" stroke="#ffffff40"/><path d="${[1200, 2400, 3600].filter((p) => p < e).map((p) => `M${p / e * 480} 24V30`).join("")}" stroke="#ffffff80"/><path d="M0 29.5H${now / e * 480}" stroke="#fff"/>${x.s.map((s) => `<path d="M${(s.s / e * 480).toFixed(1)} 28V${(24 - Math.min(.5, s.xg ?? .02) * 46).toFixed(1)}" stroke="var(${s.goal ? "--ga" : "--sv"})" stroke-width="${s.goal ? 4 : 2.4}"/>`).join("")}</svg>${goals.map((s) => `<button type="button" data-s="${s.key}" data-of="${x.g.id}" style="left:${(s.s / e * 100).toFixed(2)}%" aria-label="Goal, ${h(short(s.by))}, ${at(s)}"></button>`).join("")}</div>`; };
  // a stat's name opens its lesson in Stats 101 (zone-tools.js)
  const learn = (id, t, full) => `<button type="button" class="zn-l" data-learn="${id}" title="What is ${full}?" aria-label="${t}: what is ${full}?">${t}</button>`, GSAX = learn("gsax", "GSAx", "Goals Saved Above Expected");
  const who = (x, k) => `<div class="zn-w ${k}" style="--k:${col(x.team)}"><button type="button" class="me" data-p="${x.id}"${x.s.length ? "" : " disabled"}><span class="j">${head(x, k)}</span><span class="n"><i>${h(x.no)}</i>${h(x.name ? short(x.name) : kit(x.team).name)}</span><strong>${x.sv}</strong></button><div class="k"><p><b>${pct(x.sv, x.sa)}</b>${learn("save-pct", "SV%", "Save Percentage")}</p>${LG ? `<p><b>${x.ga}</b><span title="Goals Against">GA</span></p>` : `<p><b class="${tone(x.up)}">${sg(x.up)}</b>${GSAX}</p>`}</div>${line(x)}</div>`;
  const time = (g) => { const [p, ...r] = status(g).split(/,? /); return DONE(g) ? [r[0] || "", "Final"] : g.break ? ["End of", status(g).slice(7)] : r.length ? [p, r.join(" ")] : ["", p]; };
  const bug = (n) => { const [p, t] = time(n.g), c = (ab, v) => `<div class="c" style="--k:${col(ab)}"><span>${ab}</span><b>${v}</b></div>`; return `<div id="znBug">${c(n.away, n.g.as)}<div class="t"><small>${p}</small><b>${t}</b></div>${c(n.home, n.g.hs)}</div>`; };
  const season = (id) => { const s = (byId.get(id) || {}).seasons || {}, y = Object.keys(s).sort().pop(), x = y && s[y]; return x && y === SEASON ? x : null; }, SEASON = [...byId.values()].flatMap((g) => Object.keys(g.seasons || {})).sort().pop();
  const WORK = Object.values((window.WORKLOAD || {}).clubs || {}).flat();
  // a goalie projected to start: season line and the last five starts, one bar each
  const due = (g, i) => {
    const team = i ? g.home : g.away, p = start(g, i), s = p && season(p.id), x = p && ((window.IMPACT || {}).goalies || []).find((y) => y[0] === p.id);
    const five = p ? WORK.filter((y) => y[3] === p.id).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-5).map((y) => y[4].find((z) => z[0] === p.id)).filter((z) => z && z[1]).map((z) => 1 - z[2] / z[1]) : [];
    return `<div class="zn-due"><span class="j">${head({ team, id: p && p.id, no: p ? number(p.id) : "", name: p ? p.name : "" }, "due")}</span><b>${h(p ? short(p.name) : kit(team).name)}</b><small class="${p && p.sure ? "sure" : ""}">${!p ? LG ? "" : "Not named yet" : p.sure ? "Confirmed" : "Expected"}</small>${s ? `<small>${s.w}-${s.l}-${s.otl}, ${s.svp.toFixed(3).replace(/^0/, "")}${x ? `, <span class="${tone(x[5])}">${sg(x[5])}</span>` : ""}</small>` : ""}${five.length ? `<svg viewBox="0 0 58 24" role="img" aria-label="Save Percentage in the last ${five.length} starts: ${five.map((v) => v.toFixed(3).replace(/^0/, "")).join(", ")}"><path d="M0 23.5H58" stroke="#4a5a60"/>${five.map((v, k) => `<path d="M${k * 12} 23h8v${-Math.max(2, Math.min(21, (v - .8) * 105)).toFixed(1)}h-8z" fill="var(${v >= .9 ? "--sv" : "--ga"})"/>`).join("")}</svg>` : ""}</div>`;
  };
  let N = []; const names = (x) => { const n = N.find((y) => y.id === x.game), g = n && n.all.find((y) => y.id === x.g); return g ? g.name : ""; };
  const run = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
  // the big word, the goal light on that end, and in Overhead a push in on the net
  const say = (x) => { const e = q("#znGame .zn-say"), k = "ab"[side(x)], n = h(short(names(x))), by = x.by && h(short(x.by)); e.innerHTML = `<b>${x.goal ? "GOAL" : "SAVE"}</b><span>${x.goal ? (by ? `${by} beats ${n}` : n) : `${n}${by ? ` stops ${by}` : ""}`}</span>`; e.className = `zn-say ${k}${x.goal ? " red" : ""}`; run(e, "pop"); if (x.goal) run(q(over ? `#znOver .${k} img` : `#znFeed img[data-l=${k}]`), "hit"); if (over && !calm) run(q(`#znOver .${k} .in`), "punch"); };
  const moment = (l) => { const m = (l || []).filter((x) => x.goal || x.xg >= HUGE).pop(); if (m) setTimeout(() => say(m), calm ? 0 : 650); };

  /* ---------- a shot's own card: who, how, how far, how likely, and the NHL's video for a goal ---------- */
  const KIND = { wrist: "Wrist shot", snap: "Snap shot", slap: "Slap shot", "tip-in": "Tip-in", deflected: "Deflection", "wrap-around": "Wraparound", "between-legs": "Between the legs" }, kind = (t) => KIND[t] || (t ? t[0].toUpperCase() + t.slice(1) : "Shot");
  function card() {
    const e = q("#znShot"), n = N.find((y) => y.id === on), x = picked && n && !one && n.shots.find((y) => y.key === picked); [feed, ...cams].forEach((r) => r.hold(x ? x.key : null)); e.hidden = !x; if (!x) { picked = null; return; }
    e.classList.toggle("red", !!x.goal);
    set(e, `<small>${x.goal ? "Goal" : "Save"}, ${at(x)}</small><b>${h(x.goal ? short(x.by || names(x)) : short(names(x)))}</b>${x.goal || !x.by ? "" : `<span>on ${h(short(x.by))}</span>`}<span>${kind(x.t)}, ${feet(x)} ft${x.reb ? ", Rebound" : x.cross ? ", Cross-ice" : x.rush ? ", Rush" : ""}</span>${x.xg == null ? "" : `<span><i>${chance(x)}</i> chance to score</span>`}${x.clip ? `<a href="${h(x.clip)}" target="_blank" rel="noopener"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z"/></svg>Watch on NHL.com</a>` : ""}<button type="button" class="sh" data-share aria-label="Share this shot">Share</button><button type="button" data-shut aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`);
    // beside the shot, on the side with room
    const box = q("#znGame"), pic = over ? q(`#znOver .${"ab"[side(x)]} .ice`) : q("#znFeed .ice"), k = K || 1, b = box.getBoundingClientRect(), p = pic.getBoundingClientRect(), [u, v] = view(x).spot(x), X = (p.left - b.left) / k + u, Y = (p.top - b.top) / k + v, w = e.offsetWidth, t = e.offsetHeight, W = box.clientWidth, gap = phone ? 22 : 54;
    e.style.left = Math.max(8, Math.min(W - w - 8, X + gap + w < W - 8 ? X + gap : X - gap - w)) + "px"; e.style.top = Math.max(over || phone ? 8 : 58, Math.min(box.clientHeight - t - (phone ? 8 : over ? 246 : 236), Y - t * .6)) + "px";
  }
  const open = (x, fly) => { picked = x.key; if (fly) { view(x).again(x); if (!calm) setTimeout(() => say(x), 650); } card(); };

  /* ---------- the lists beside the wall ---------- */
  const last = short;
  const rank = (G) => `<h2>${LG ? "Save Percentage" : GSAX}</h2>` + (LG ? G.filter((x) => x.sa).sort((a, b) => b.sv / b.sa - a.sv / a.sa || b.sv - a.sv) : G).map((x, i) => `<button type="button" class="zn-r" data-p="${x.id}" data-of="${x.g.id}" style="--c:${col(x.team)}"><i>${i + 1}</i><b>${h(last(x.name))}</b><strong class="${tone(x.up)}">${LG ? pct(x.sv, x.sa) : sg(x.up)}</strong></button>`).join("");
  const top = (B) => (B.length ? "<h2>Best Saves<small>Odds</small></h2>" : "") + B.map((x) => `<button type="button" class="zn-s" data-s="${x.key}" data-of="${x.game}"><b>${h(last(x.who.name))}</b><strong>${chance(x)}</strong></button>`).join("");
  // another league's season GSAx, in place of Best Saves: its chances are only good enough for a whole season
  let yr = null; if (LG && LG.gsax) json(LG.gsax).then((d) => { yr = d; draw(); }).catch(() => {});
  const year = () => `<h2>${GSAX}<small>This Season</small></h2>` + yr.goalies.map(([id, n, team, , , , x]) => `<button type="button" class="zn-r" disabled style="--c:${col(team)}"><b>${h(GRP_JERSEY.short(n, yr.goalies.map((y) => y[1])))}</b><strong class="${tone(x)}">${sg(x)}</strong></button>`).join("") + `<p class="nt">${h(LG.note)}</p>`;
  function hot(G, live) {
    const zero = G.filter((x) => x.sa >= 10 && !x.ga && x.run != null).sort((x, y) => y.sv - x.sv).slice(0, 2), fit = G.filter((x) => ON(x.g) || !live), roll = fit.filter((x) => x.run >= 5).sort((x, y) => y.run - x.run)[0];
    const siege = fit.filter((x) => ON(x.g) && x.s.length).map((x) => { const end = Math.max(...N.find((n) => n.g === x.g).shots.map((s) => s.s)); return [x, x.s.filter((s) => s.s > end - 600).length]; }).filter((x) => x[1] >= 5).sort((x, y) => y[1] - x[1])[0];
    return [...zero.map((x) => [DONE(x.g) ? "Shutout" : "Shutout watch", x, x.sv]), roll && ["Straight saves", roll, roll.run], siege && ["Last 10 min", siege[0], siege[1]]].filter(Boolean).filter((x, i, l) => l.findIndex((y) => y[1].id === x[1].id) === i).slice(0, 3);
  }
  const heatHtml = (l) => (l.length ? "<h2>Heat Check</h2>" : "") + l.map(([t, x, w]) => `<button type="button" class="zn-s" data-p="${x.id}" data-of="${x.g.id}"><b>${h(last(x.name))}</b><small>${t}</small><strong>${w}</strong></button>`).join("");

  /* ---------- the stage: 1600 wide or more, scaled to fill the window, so every space keeps its proportion. Phones get a column that scrolls inside the frame ---------- */
  // the frame is a collectible, so it is always shown whole with open space on all four sides (Goldy, 2026-12-30). edge: the page inside it, from the left, top and bottom
  let K = 1, W = 0, H = 0, phone = false, edge = [74, 79, 44];
  function stage() {
    phone = innerWidth < 900; const w = innerWidth, t = root.clientHeight, st = q("#znStage"); K = phone ? 1 : Math.max(.8, Math.min(w / 1600, t / 900)); W = w / K; H = t / K; edge = phone ? [21, 42, 22] : [74, 79, 44]; st.style.cssText = `width:${W}px;height:${H}px;transform:scale(${K});--x:${edge[0] + 1}px;--t:${edge[1] + 1}px;--f:${edge[2] + 1}px`; root.classList.toggle("ph", phone); root.classList.toggle("slim", !phone && W < 1480);
  }
  const size = (e, w, l, t, ar) => { e.style.cssText = `width:${w}px;height:${w / ar}px;left:${l}px;top:${t}px`; };
  function lay() {
    // The Feed: the whole sheet stays in view between the top row and the goalies
    const f = q("#znFeed"), w = f.clientWidth, t = f.clientHeight; if (w && !over) { const low = phone ? 0 : 196, k = phone ? w * 1.1 : Math.min(Math.max(w, (t - 90) * 16 / 9), w / .92), kh = k * 9 / 16; size(q(".art", f), k, (w - k) / 2, phone ? (t - kh) / 2 - kh * .085 : Math.min(90, t - low - 20 - (A.sheet.W > 45 ? .806 : .775) * kh), 16 / 9); }
    if (over) for (const e of root.querySelectorAll("#znOver .in")) { const a = e.clientWidth, b = e.clientHeight, k = Math.max(a, b * .8); size(q(".art", e), k, (a - k) / 2, (b - k / .8) / 2, .8); }
    [feed, ...cams].forEach((r) => r.draw());
  }
  function frames(n) {
    const c = n ? [col(n.away), col(n.home)] : [NEUTRAL, NEUTRAL], s = phone ? .3 : .78, own = M[mine.team]; A.frame(q("#znFrame"), SKINS[0][0], edge[0], edge[1], W - 2 * edge[0], H - edge[1] - edge[2], s, ...(own ? [own[0], own[0], own[1]] : c));
  }

  /* ---------- Settings: the frame, and a favorite team whose colors it wears (Goldy, 2026-12-30). Everyone gets Base for now; Signal and Scope are teased. Only frames Goldy has picked to show go in SKINS: every other frame stays private, out of this public repo. The team is kept on this device ---------- */
  const SKINS = [["deck", "Base"], ["signal", "Signal"], ["scopelock", "Scope"]], 
    // Coming Soon in My Vault, Goldy's picks: a third entry is the club whose colors a live frame wears; the others are pictures, img/next-<name>.webp
    NEXT = [["analyzer", "Analyzer"], ["signal", "Signal", "ANA"], ["scopelock", "Scope", "COL"], ["deck-first", "First Deck"], ["hull", "Hull"], ["legends", "Legends"]],
    CLUBS = "ANA Anaheim Ducks|BOS Boston Bruins|BUF Buffalo Sabres|CAR Carolina Hurricanes|CBJ Columbus Blue Jackets|CGY Calgary Flames|CHI Chicago Blackhawks|COL Colorado Avalanche|DAL Dallas Stars|DET Detroit Red Wings|EDM Edmonton Oilers|FLA Florida Panthers|LAK Los Angeles Kings|MIN Minnesota Wild|MTL Montreal Canadiens|NJD New Jersey Devils|NSH Nashville Predators|NYI New York Islanders|NYR New York Rangers|OTT Ottawa Senators|PHI Philadelphia Flyers|PIT Pittsburgh Penguins|SEA Seattle Kraken|SJS San Jose Sharks|STL St. Louis Blues|TBL Tampa Bay Lightning|TOR Toronto Maple Leafs|UTA Utah Mammoth|VAN Vancouver Canucks|VGK Vegas Golden Knights|WPG Winnipeg Jets|WSH Washington Capitals".split("|").map((x) => [x.slice(0, 3), x.slice(4)]);
  let mine = {}; try { mine = JSON.parse(localStorage.getItem("goaliezone")) || {}; } catch (e) { /* private windows start fresh */ }
  delete mine.skin; if (!CLUBS.some(([k]) => k === mine.team)) delete mine.team;
  function settings(show) {
    const e = q("#znSet"); if (show != null) { e.hidden = !show; q("#znGear").setAttribute("aria-expanded", show); } if (e.hidden) return;
    const own = M[mine.team];
    set(q("#znSkins"), SKINS.map(([k, t], i) => `<div data-skin="${k}"${i ? ' class="soon"' : ""}><canvas aria-hidden="true"></canvas><b>${t}</b>${i ? "<small>Coming soon</small>" : ""}</div>`).join("")); set(q("#znClubs"), CLUBS.map(([k, t]) => `<button type="button" data-club="${k}" title="${t}" aria-label="${t}" style="--c:${col(k)};--d:${M[k][1]}">${k}</button>`).join("") + `<button type="button" data-club="">No favorite</button>`);
    e.querySelectorAll("[data-skin]").forEach((b) => { const cv = q("canvas", b); A.frame(cv, b.dataset.skin, 15, 22, cv.clientWidth - 30, cv.clientHeight - 34, .2, ...(own && !b.matches(".soon") ? [own[0], own[0], own[1]] : [NEUTRAL, NEUTRAL])); });
    e.querySelectorAll("[data-club]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.club === (mine.team || "")));
  }
  const choose = (x) => { mine = { ...mine, ...x }; if (!mine.team) delete mine.team; try { localStorage.setItem("goaliezone", JSON.stringify(mine)); } catch (e) { /* it still holds for this visit */ } laid = ""; draw(); settings(); root.dispatchEvent(new Event("mine")); };
  window.ZONE_MINE = { skins: SKINS.slice(0, 1), next: NEXT, art: new URL("nhl/img/", HERE).href, clubs: CLUBS, team: () => mine.team, metal: (k) => M[k || mine.team], neutral: NEUTRAL, kit, choose };   // My Vault (zone-games.js) and accounts (zone-account.js)
  // what is on screen, for the Share pictures (zone-share.js). big: the goalie of the moment filling the screen
  let star = null;
  window.ZONE_NOW = (big) => {
    const n = big && star ? N.find((y) => y.id === star.n) : N.find((y) => y.id === on), goalie = big ? star && star.g : n && one && n.all.find((x) => x.id === one), x = n && !goalie && picked && n.shots.find((y) => y.key === picked), night = [...N].sort((a, b) => heat(b) - heat(a)), at_ = re ? re.date : off ? off.date : day;
    return { kind: !N.length ? "" : !n ? "night" : goalie ? "goalie" : !ON(n.g) && !DONE(n.g) ? "soon" : x ? "shot" : "game", cam: !n && clean ? "clean" : over ? "over" : "feed", n, goalie, x, title: big && star ? star.title : "", games: N, night, live: N.some((y) => ON(y.g)), date: at_ ? new Date(at_ + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "", stamp: at_ };
  };
  window.ZONE_WORDS = { feet, plain: !!LG, short, last: (x) => last(x), sg, tone, pct, chance, at, status, clock: kick, on: ON, done: DONE, col, paint, kit, number, start, season, kind: (t) => kind(t), names: (x) => names(x), high: (g) => g.s.filter((x) => x.xg >= .15).length }; root.dispatchEvent(new Event("words"));

  function draw() {
    const list = off ? off.games : games; N = (re ? replayed() : list).map(look); if (on && (when || off) && !N.some((n) => n.id === on)) { on = 0; one = 0; }
    const played = N.filter((n) => ON(n.g) || DONE(n.g)), live = N.some((n) => ON(n.g)), G = N.flatMap((n) => n.all).sort((a, b) => (b.up ?? -99) - (a.up ?? -99)), best = N.flatMap((n) => n.shots.filter((x) => !x.goal && x.xg != null).map((x) => ({ ...x, who: n.all.find((y) => y.id === x.g) }))).filter((x) => x.who).sort((a, b) => b.xg - a.xg).filter((x, i, l) => l.findIndex((y) => y.g === x.g) === i).slice(0, 8);
    // what is new since the last draw: shots per game, and goals
    const fresh = new Map(); N.forEach((n) => { const k = had.get(n.id); if (k != null && n.shots.length > k && n.shots.length - k < 14) fresh.set(n.id, n.shots.slice(k)); had.set(n.id, n.shots.length); });
    const goals = N.filter((n) => { const k = had2.get(n.id), t = n.g.as + n.g.hs, up = k != null && t > k; had2.set(n.id, t); return up; });
    const now = Date.now(), pool = live ? N.filter((n) => ON(n.g)) : played.length ? played : N;
    if (tv && now > tvAt) { const s = goals[0]; if (s) { on = s.id; tvAt = now + 15e3; } else if (on) { on = 0; tvAt = now + 3e4; } else if (pool.length) { on = [...pool].sort((a, b) => heat(b) - heat(a))[0].id; tvAt = now + 2e4; } one = 0; }

    const long = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    const DOT = `<i class="dot${live && !off && !re ? " on" : ""}"></i>`;   // the GRP's glowing dot (Goldy, 2026-12-31): gold, or red and pulsing while games are on
    q("#znState").toggleAttribute("data-day", !!(re || off || when && games.length));
    set(q("#znState"), re ? `${DOT}<b>Replay</b> ${h(long(re.date))}` : off ? `${DOT}${h(long(off.date))}${list.length ? "" : ", no games"}` : !when ? (fails ? "The scores aren't loading. Trying again shortly." : "Getting tonight's games") : !games.length ? `No ${LG ? LG.name : "NHL"} games today` : `${live ? `${DOT}<b>Live</b> ` : DOT}${LG && day > LG.today() ? "Next games: " : ""}${h(long(day))}${live && now - when > 9e4 ? `, last update ${clock(when)}` : ""}`);
    const last1 = !LG && (window.IMPACT || {}).last, rb = q("#znReplay"), word = re ? (re.t < re.end ? "Stop the replay" : off ? "Back to the final scores" : "Back to tonight") : "Replay the night"; rb.hidden = !re && (off ? !played.length : live || (!when && !fails) || !(played.length || last1)); rb.ariaLabel = rb.title = word; rb.classList.toggle("on", !!re);
    const n = N.find((x) => x.id === on), v = q("#znGame"), soon = n && !ON(n.g) && !DONE(n.g), me = n && one && n.all.find((x) => x.id === one), show = soon ? "soon" : me ? "one" : "duel";
    root.dataset.view = on ? "game" : "wall"; root.dataset.cam = over && show === "duel" ? "over" : "feed"; const f = document.activeElement, keep = f && f.closest("#znGames,#znLog,#znRank,#znSaves,#znHeat,#znWall,#znDuel") && ["g", "s", "p"].map((k) => f.dataset[k] && [f.parentElement.closest("[id]").id, k, f.dataset[k]]).find(Boolean);
    root.dataset.wall = clean ? "clean" : over ? "over" : "feed"; days(); root.querySelectorAll("#znViews [data-cam]").forEach((b) => { const c = b.dataset.cam; b.hidden = show !== "duel"; b.setAttribute("aria-pressed", c === (!n && clean ? "clean" : over ? "over" : "feed")); }); q("#znAll").setAttribute("aria-pressed", !on);

    root.classList.toggle("many", N.length > 12); set(q("#znGames"), N.map(gm).join(""));
    q("#znGames").getAnimations({ subtree: true }).forEach((a) => { if (a.animationName === "barsweep") a.startTime = 0; });
    if (n) {
      v.style.setProperty("--a", col(n.away)); v.style.setProperty("--b", col(n.home)); v.dataset.show = show;
      if (show !== "duel" || !over) A.dress(q("#znFeed .bg"), "feed", { a: ICE, b: ICE, home: paint(n.home) });
      if (soon) set(q("#znSoon"), `${due(n.g, 0)}<div class="at"><b>${kick(n.g.start)}</b><span>${n.away} at ${n.home}</span></div>${due(n.g, 1)}`);
      else if (me) solo(me, n);
      else {
        set(q("#znDuel"), who(n.a, "a") + bug(n) + who(n.b, "b")); const cut = seenGame !== `${n.id}${over}`, new_ = cut ? null : fresh.get(n.id); seenGame = `${n.id}${over}`;
        if (over) cams.forEach((r, i) => { A.dress(q(`#znOver .${"ab"[i]} .bg`), "over", { a: "", b: ICE, home: paint(n.home) }); r.show(n.shots.filter((x) => side(x) === i), new_ && new_.filter((x) => side(x) === i), cut, tones(n)); }); else feed.show(n.shots, new_, cut, tones(n));
        moment(new_);
      }
      if (show !== "duel") { feed.show([], null, true); seenGame = ""; }
    }
    const look_ = [on, over, show, W, H, phone, n && n.away].join(); if (look_ !== laid) { laid = look_; lay(); frames(n); }
    q("#znSide").hidden = false; card(); wall(n ? [] : N, fresh);
    set(q("#znRank"), rank(G)); set(q("#znSaves"), yr ? year() : top(best)); set(q("#znHeat"), heatHtml(hot(G, live))); q("#znLate").hidden = !spare || !!re || !!off; alerts(); turn(0);
    const every = [...fresh.values()].flat(), logo = q("#znAll"), beat = every.some((x) => x.goal) ? "goal" : (n ? fresh.get(n.id) : every.length && every) ? "save" : "";   // the logo: red for a goal in any game, green for a shot on screen
    if (beat && !(beat === "save" && logo.classList.contains("goal"))) { logo.classList.remove("save"); run(logo, beat); clearTimeout(rest); rest = setTimeout(() => logo.classList.remove("save", "goal"), 3000); }
    goals.forEach((x) => root.querySelectorAll(`.zn-g[data-g="${x.id}"],.zn-t[data-g="${x.id}"]`).forEach((e) => run(e, "hit")));
    if (keep && !document.contains(f)) { const e = q(`#${keep[0]} [data-${keep[1]}="${keep[2]}"]`); if (e) e.focus({ preventScroll: true }); }
  }
  let seenGame = "", laid = "", rest;

  /* ---------- the wall: every game at once ---------- */
  // a panel: cut corners, a notch over the score, each club's color over its goalie and a small mark for each period played.
  // While the clock runs, a light travels along the two color bars and the period's mark breathes
  function hud(w, h, a, b, on, all, live) {
    const c = 16, m = w / 2, n = w * .2, p = (d, k, o = "") => `<path d="${d}" stroke="${k}"${o}/>`, s = Math.min(18, w * .07), x0 = m - (all * (s + 6) - 6) / 2, L = `M${c + 4} 1H${m - n - 16}`, R = `M${w - c - 4} 1H${m + n + 16}`;
    return `<svg class="hud" viewBox="0 0 ${w} ${h}" aria-hidden="true">` + p(`M${c} 1H${m - n - 12}L${m - n} 11H${m + n}L${m + n + 12} 1H${w - c}L${w - 1} ${c}V${h - c}L${w - c} ${h - 1}H${c}L1 ${h - c}V${c}Z`, "#7fa3ae40", ' class="glass"') + p(L, a) + p(R, b)
      + (live ? p(L, "#fff", ' class="run" pathLength="100"') + p(R, "#fff", ' class="run" pathLength="100"') : "") + Array.from({ length: all }, (_, i) => p(`M${x0 + i * (s + 6)} ${h - 1}h${s}`, i < on ? "#b9ccd4" : "#2a3a41", live && i === on - 1 ? ' class="now"' : "")).join("") + "</svg>";
  }
  // alerts: goalie-alerts.js decides them. Each one gets a small panel on the right, and the game's own panel lights up with its biggest one
  const GLOW = { sh: "#ff5a52", three: "#ff5a52", ebug: "#ff5a52", ebugin: "#ff5a52", change: "#ff5a52", tied: "#ffc53d", goal: "#ffc53d", assist: "#ffc53d" }, BRIEF = { duel: "Goalie Duel", tied: "Final 2:00", debutwatch: "Debut Watch", firstwatch: "Rookie Lap", ebugin: "EBUG", ebug: "EBUG" }, bells = new Map();
  const rung = () => (!BELL || re || off ? [] : N.flatMap((n) => {
    const g = n.g, { sit, ...x } = g, r = plays.get(n.id), full = (a) => a.name || (byId.get(a.goalie) || {}).name || [n.a, n.b].filter((y) => y.id === a.goalie).map((y) => y.name)[0] || "", who = (a) => last(full(a)), mmss = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    return BELL.now({ ...x, live: ON(g), over: DONE(g), ...(spare ? {} : { sit }) }, (r && r.bell) || null, [0, 1].map((i) => (start(g, i) || {}).id), FIRSTS).filter((a) => a.on || BIG[a.kind]).map((a) => ({ ...a, game: n.id, full: full(a), brief: BRIEF[a.kind] || a.title,
      name: a.kind === "duel" ? [n.a, n.b].map((y) => last(y.name)).join(", ") : a.kind === "tied" ? `${n.away} ${g.as}, ${n.home} ${g.hs}` : who(a) || a.team, note: a.left != null ? mmss(a.left) : ["donut", "tied"].includes(a.kind) ? g.clock.replace(/^0/, "") : ON(g) ? a.team : kick(g.start) }));
  }).sort((a, b) => RANKS.indexOf(a.kind) - RANKS.indexOf(b.kind) || (b.at || 0) - (a.at || 0))), RANKS = Object.keys((BELL || {}).TITLE || {}), quiet = (a) => a.kind === "sh";
  // the rare ones take the whole screen for a moment: goalie points, shutouts, debuts, first starts and emergency goalies (Goldy, 2026-12-30)
  const BIG = { goal: "", assist: "", shutout: "", debut: "First NHL game", first: "First NHL start", ebug: "Emergency goalie dressed", ebugin: "Emergency goalie in net" }, told = new Set(), queue = []; let showing = 0;
  function moments(l, first) {
    l.filter((x) => x.kind in BIG && !told.has(x.id)).forEach((x) => { told.add(x.id); if (!first) queue.push(x); }); if (!showing) nextMoment();
  }
  function nextMoment() {
    const e = q("#znMoment"), x = queue.shift(); clearTimeout(showing); showing = 0; const n = x && N.find((y) => y.id === x.game); if (!x) { e.hidden = true; return; } if (!n || (on && on !== x.game) || one || picked || !q("#znSet").hidden || !q("#znShare").hidden) return nextMoment();
    const g = n.all.find((y) => y.id === x.goalie) || { id: x.goalie, team: x.team, no: number(x.goalie), name: x.full, s: [] }, sub = BIG[x.kind] || (x.kind === "shutout" && g.sv ? `${g.sv} saves` : `${n.away} ${n.g.as}, ${n.home} ${n.g.hs}`);
    star = { n: x.game, g, title: x.title }; e.dataset.g = x.game; e.style.setProperty("--k", GLOW[x.kind] || "var(--sv)"); e.style.setProperty("--c", col(x.team)); e.innerHTML = `<span class="j">${head(g, "moment")}</span><u>${x.title}</u><b>${h(short(x.full || x.name))}</b><small>${h(sub)}</small><i></i>`; e.hidden = false; run(e, "in"); showing = setTimeout(nextMoment, 6000);
  }
  function alerts() {
    const box = q("#znAlerts"), all = rung(), l = all.filter((x) => x.on), first = !box.seen; if (when) box.seen = 1; moments(all, first);
    bells.forEach((e, id) => { if (!l.some((x) => x.id === id)) { e.remove(); bells.delete(id); } });
    const fresh = l.filter((x) => !bells.has(x.id));
    fresh.reverse().forEach((x) => { const e = document.createElement("button"); e.type = "button"; e.className = "zn-a"; e.dataset.g = x.game; e.style.setProperty("--k", GLOW[x.kind] || "var(--sv)"); e.innerHTML = "<span></span><b></b><small></small>"; bells.set(x.id, e); quiet(x) ? box.append(e) : box.prepend(e); if (!first && !quiet(x)) run(e, "new"); });
    l.forEach((x) => [x.title, x.name, x.note].forEach((v, i) => { const c = bells.get(x.id).children[i]; if (c.textContent !== v) c.textContent = v; }));
    box.hidden = !l.length; log(new Set(l.map((x) => x.id)));
    tiles.forEach((t, id) => { const x = l.find((y) => y.game === id), e = t.e, was = e.dataset.al || ""; if (was === (x ? x.id : "")) return; if (!x) { delete e.dataset.al; e.classList.remove("al", "ping"); framed(e); return; } e.dataset.al = x.id; e.style.setProperty("--k", GLOW[x.kind] || "var(--sv)"); q(".tag", e).textContent = x.brief; e.classList.add("al"); framed(e); if (!first && !quiet(x) && fresh.includes(x)) run(e, "ping"); });
  }
  /* Latest Alerts (Goldy, 2027-01-01): goals, big saves, wins, shutouts and every alert from goalie-alerts.js, newest first. The ones happening now are the panels above it.
     The feed gives no time of day, so a moment that was there when the page opened gets an estimate from its game's start, and a new one the time it came in */
  const WON = "#ffc53d", stamps = new Map(), SHORT = 5; let more = "", logDay = "";
  function happened(n) {
    const g = n.g, r = plays.get(n.id), read = off || re ? g.read : r, bell = (read || {}).bell, out = [], add = (id, s, kind, name, note, c, to) => out.push({ id: `${n.id}-${id}`, s, kind, name, note, c, to, n, who: +(/data-p="(\d+)/.exec(to) || [])[1] || (n.shots.find((y) => y.key === id) || {}).g }), when_ = (s) => `P${Math.min(4, Math.floor(Math.max(0, s - 1) / 1200) + 1)}`.replace("P4", "OT");
    n.shots.forEach((x) => { const gl = n.all.find((y) => y.id === x.g); if (x.goal) add(x.key, x.s, `Goal on ${gl ? h(short(gl.name)) : ""}`, short(x.by) || (x.home ? n.away : n.home), when_(x.s), "var(--bad,#ff7168)", `data-s="${x.key}" data-of="${n.id}"`); else if (gl && x.xg >= HUGE) add(x.key, x.s, `Big Save, ${chance(x)} odds`, short(gl.name), when_(x.s), "var(--sv)", `data-s="${x.key}" data-of="${n.id}"`); });
    ((read || {}).goals || []).filter((x) => x.open && !re).forEach((x) => add(`en${x.s}`, x.s, "Empty Net Goal", short(x.by) || (x.home ? n.home : n.away), when_(x.s), "var(--bad,#ff7168)", `data-g="${n.id}"`));
    if (!re && bell) bell.list.forEach((a) => add(a.id, a.at ?? 0, a.title, short(a.name) || a.team, when_(a.at ?? 0), GLOW[a.kind] || "var(--sv)", `data-p="${a.goalie}" data-of="${n.id}"`));
    if (DONE(g) && g.as !== g.hs && n.all.length) {
      // the win goes to the one goalie that club used; when two played the feed doesn't say who gets it, so the club is named
      const home = +(g.hs > g.as), end = Math.max(3600, ...n.shots.map((s) => s.s)) + 1, one = (i) => { const u = bell ? bell.used[i] : n.all.filter((y) => y.team === (i ? n.home : n.away)); return u.length === 1 ? n.all.find((y) => y.id === u[0].id) : null; };
      const zero = [0, 1].filter((i) => { const x = one(i); return x && x.s.length && !x.ga && !((read || {}).goals || []).some((y) => y.home === 1 - i); }); zero.forEach((i) => { const x = one(i); add(`so${i}`, end + 1, "Shutout", short(x.name), `${x.sv} SV`, WON, `data-p="${x.id}" data-of="${n.id}"`); });
      if (!zero.includes(home)) { const x = one(home); add("win", end, "Win", x ? short(x.name) : home ? n.home : n.away, `${Math.max(g.as, g.hs)}–${Math.min(g.as, g.hs)}`, WON, x ? `data-p="${x.id}" data-of="${n.id}"` : `data-g="${n.id}"`); }
    }
    return out;
  }
  function log(up) {
    const box = q("#znLog"), key = re ? "re" : off ? off.date : day, first = key !== logDay || !when; if (key !== logDay) { logDay = key; stamps.clear(); more = ""; } const now = Date.now();
    const l = N.flatMap(happened).filter((x) => !up.has(x.id.slice(`${x.n.id}-`.length))); l.forEach((x) => { x.fresh = !stamps.has(x.id) && !first; if (!stamps.has(x.id)) stamps.set(x.id, first ? Math.min(now, Date.parse(x.n.g.start) + 6e5 + x.s * 1900 + Math.min(3, Math.floor(x.s / 1200)) * 111e4) : now); });
    l.sort((a, b) => (re ? b.s - a.s : stamps.get(b.id) - stamps.get(a.id) || b.s - a.s)); const all = more === "log"; tickers(l); const keep = all ? l : l.slice(0, Math.max(3, SHORT - q("#znAlerts").childElementCount)), soon = N.filter((n) => !ON(n.g) && !DONE(n.g)).map((n) => n.g.start).sort()[0];
    set(box, keep.map((x) => `<button type="button" class="zn-s${x.fresh ? " new" : ""}" ${x.to} style="--k:${x.c}"><b>${h(x.name)}</b><strong>${x.note}</strong><small>${x.kind}</small></button>`).join("") || (q("#znAlerts").hidden ? `<p>${soon ? `Starts ${kick(soon)}` : N.length ? "None yet" : "No games"}</p>` : "")); more_(q("#znLogMore"), "log", l.length, keep.length);
  }
  /* Clean's HUD scroller, one inside every game's frame (Goldy, 2027-01-01: "the hud scroller should be for each individual game", "not a door but a window"): Game Pulse, Goldy's pick of three: that game's own moments one at a time, newest first, then each goalie's saves so far, over every shot of the game on a line (away goalie's above it, home goalie's below, taller for a harder chance, goals in red).
     It waits under the mouse, and a new moment starts it over with a flash. The Latest list on the right has the same moments as buttons, so a screen reader skips these */
  function pulse(n) {
    const end = Math.max(3600, n.g.period > 3 ? 3900 : 0, ...n.shots.map((x) => x.s + 20));
    return `<svg viewBox="0 0 ${end} 20" preserveAspectRatio="none"><path d="M0 10H${end}${[1200, 2400, 3600].filter((x) => x < end).map((x) => `M${x} 3V17`).join("")}" stroke="#7fa3ae80" vector-effect="non-scaling-stroke"/>${n.shots.map((x) => `<path d="M${x.s} 10v${(x.home ? 1 : -1) * (x.goal ? 10 : 2 + Math.min(1, (x.xg ?? .02) / .3) * 7)}" stroke="var(--${x.goal ? "ga" : "sv"})" stroke-width="${x.goal ? 3 : 1.6}" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`;
  }
  // one box per goalie (Goldy, 2027-01-01: "individual goalie boxes"): each goalie's own moments over the shots that goalie faced, on the game's clock, so the two lines of one game still match up
  const DUO = `<span class="bx"></span><span class="bx"></span><span class="m"></span><span class="gl" aria-hidden="true"></span>`, BXI = `<span class="in"><span class="pc"></span><span class="nm"></span><span class="tk" aria-hidden="true"></span></span>`;
  const own = (n, g) => { const end = Math.max(3600, n.g.period > 3 ? 3900 : 0, ...n.shots.map((x) => x.s + 20)), now = ON(n.g) ? Math.max(0, ...n.shots.map((x) => x.s)) : end;
    return `<svg viewBox="0 0 ${end} 20" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="M0 20H${end}${[1200, 2400, 3600].filter((x) => x < end).map((x) => `M${x} 0V20`).join("")}" stroke="#7fa3ae60" vector-effect="non-scaling-stroke"/>${n.shots.filter((x) => !!x.home === (g.team === n.home)).map((x) => `<path d="M${x.s} 20V${x.goal ? 0 : 20 - 5 - Math.min(1, (x.xg ?? .02) / .3) * 13}" stroke="var(--${x.goal ? "ga" : "sv"})"${x.g === g.id ? "" : ' opacity=".35"'} stroke-width="${x.goal ? 4 : 2}" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`; };
  function duo(t, n, soon, p, c) {
    const e = t.e; if (!t.duo) { t.duo = [{}, {}]; e.innerHTML = '<span class="tag"></span>' + DUO + '<button type="button" class="go"></button>'; e.querySelectorAll(".bx").forEach((b, i) => { b.innerHTML = BXI; b.style.setProperty("--k", col(i ? n.home : n.away)); t.duo[i].e = b; }); }
    [n.a, n.b].forEach((g, i) => { const b = t.duo[i].e, s = start(n.g, i); set(q(".pc", b), face(g, n.g.start)); set(q(".nm", b), `<b>${g.name ? h(short(g.name)) : kit(g.team).name}</b>${soon ? `<small>${s ? (s.sure ? "Confirmed" : "Expected") : "TBD"}</small>` : ""}`); });
    // the score the way a broadcast shows it: club, goals, the clock, goals, club
    const fin = DONE(n.g), side = (i) => { const a = i ? n.g.hs : n.g.as, b = i ? n.g.as : n.g.hs, v = soon ? "" : `<strong>${a}</strong>`, u = `<u style="--k:${col(i ? n.home : n.away)}">${i ? n.home : n.away}</u>`; return `<span class="sd${fin && a < b ? " lo" : ""}">${i ? v + u : u + v}</span>`; };
    set(q(".m", e), `${side(0)}<small>${soon ? `${clock(n.g.start)}${other(n.g.start) ? `<i>${other(n.g.start)}</i>` : ""}` : `${p} ${c}`}</small>${side(1)}`); e.classList.toggle("lv", ON(n.g));
    const go_ = q(".go", e); go_.dataset.g = n.id; go_.setAttribute("aria-label", `${n.away} ${soon ? "" : n.g.as}, ${n.home} ${soon ? clock(n.g.start) : `${n.g.hs}, ${p} ${c}`}, ${[n.a, n.b].map((g) => g.name).filter(Boolean).join(" and ")}`);
    if (!soon && !q(".hl", e)) e.insertAdjacentHTML("beforeend", `<button type="button" class="hl" data-reel="${n.id}">${PLAY}Highlights</button>`);
  }
  /* Highlights (Goldy, 2027-01-01: "a Highlights tab on the frame itself", "Official links plus fan finds"): the goals, the NHL's recap and condensed game, and the saves members found and Goldy approved (zone-highlights.js). Links only, each opens on its own site */
  const reel = document.createElement("section"); reel.id = "znReel"; reel.hidden = true; let reeled = null;
  const PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z"/></svg>', clip = (url, b, kind, note, k) => `<a class="ri" href="${h(url)}" target="_blank" rel="noopener" style="--k:var(${k})">${PLAY}<b>${b}</b><small>${kind}</small><i>${note}</i></a>`;
  const shutReel = (back) => { if (reel.hidden) return; reel.hidden = true; const t = tiles.get(reeled), b = t && q(".hl", t.e); reeled = null; if (back && b) b.focus(); };
  async function openReel(id) {
    const n = N.find((x) => x.id === id), t = tiles.get(id); if (!n || !t) return; reeled = id; const HL = window.ZONE_HIGHLIGHTS, W = q("#znWall"), e = t.e;
    const film = HL ? HL.film(n.g) : {}, goals = n.shots.filter((x) => x.goal && x.clip), on_ = (x) => `P${Math.min(4, Math.floor(Math.max(0, x.s - 1) / 1200) + 1)}`.replace("P4", "OT"), list = (saves) => [film.recap && clip(film.recap, "Recap", "", "NHL.com", "--sv"), film.condensed && clip(film.condensed, "Condensed Game", "", "", "--sv"), ...goals.map((x) => clip(x.clip, h(short(x.by) || (x.home ? n.away : n.home)), "Goal", on_(x), "--ga")), ...saves.map((x) => clip(x.url, h(short((n.all.find((g) => g.id === +x.goalie) || {}).name || "Save")), "Save", h(x.site), "--sv"))].filter(Boolean).join("") || "<p>No videos yet</p>";
    reel.innerHTML = `<div class="rh"><b>Highlights</b>${HL && HL.send ? '<button type="button" data-send>Send a Save</button>' : ""}<button type="button" data-close>Close</button></div><div class="rg">${list([])}</div>`; reel.setAttribute("aria-label", `Highlights, ${n.away} at ${n.home}`); W.append(reel); reel.hidden = false;
    // as big as the game's window, and never too small to read on a busy night
    const w = Math.min(W.clientWidth - 16, Math.max(e.offsetWidth, phone ? 0 : 480)), t_ = Math.max(e.offsetHeight, phone ? 250 : 270); reel.style.cssText = `width:${w}px;height:${t_}px;left:${Math.max(8, Math.min(W.clientWidth - w - 8, e.offsetLeft + (e.offsetWidth - w) / 2))}px;top:${Math.max(8, phone ? e.offsetTop : Math.min(W.scrollHeight - t_ - 8, e.offsetTop + (e.offsetHeight - t_) / 2))}px`;
    q("[data-close]", reel).focus({ preventScroll: true }); if (HL) { const l = await HL.saves(id); if (l.length && reeled === id && q(".rg", reel)) q(".rg", reel).innerHTML = list(l); }
  }
  function sendSave() {
    const n = N.find((x) => x.id === reeled), A = window.ZONE_ACCOUNT, box = q(".rg,form", reel); if (!n || !box) return; if (!A || !A.member()) { shutReel(); return A && A.join(); }
    const f = document.createElement("form"); f.innerHTML = `<label>Link to the video<input name="url" type="url" required placeholder="https://"></label><label>Goalie<select name="goalie">${n.all.filter((g) => g.name).map((g) => `<option value="${g.id}">${h(short(g.name))}</option>`).join("")}</select></label><label class="ck"><input name="own" type="checkbox">This is my own video</label><button>Send</button><p role="status">Use links from the NHL, a team, a league or a broadcaster, or your own video. <a href="mailto:hello@goaliezone.tv?subject=Report%20a%20Link">Report a Link</a></p>`; box.replaceWith(f); f.url.focus({ preventScroll: true });
    f.onsubmit = async (e) => { e.preventDefault(); const b = q("button", f), p = q("p", f); b.disabled = true; try { p.textContent = await window.ZONE_HIGHLIGHTS.send({ url: f.url.value.trim(), game: n.id, goalie: +f.goalie.value, own: f.own.checked }); f.url.value = ""; } catch (x) { p.textContent = x.message; } b.disabled = false; };
  }
  root.addEventListener("click", (v) => { const b = v.target.closest(".hl"); if (b) { v.stopPropagation(); return openReel(+b.dataset.reel); } if (v.target.closest("#znReel")) { if (v.target.closest("[data-close]")) shutReel(true); else if (v.target.closest("[data-send]")) sendSave(); else if (v.target.closest("a")) return; v.stopPropagation(); } else shutReel(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !reel.hidden) { e.stopImmediatePropagation(); shutReel(true); } }, true);
  function tickers(l) {
    if (BOX) { tiles.forEach((t, id) => { const n = N.find((x) => x.id === id); if (!n || !t.duo) return; [n.a, n.b].forEach((g, i) => {
      const d = t.duo[i], box = q(".tk", d.e), wide = box.clientWidth, on_ = ON(n.g) || DONE(n.g); d.e.classList.toggle("tks", on_); if (!on_ || !wide) return;
      const list = l.filter((x) => x.n.id === id && x.who === g.id && x.kind !== "Win").slice(0, 8).map((x) => ({ ...x, kind: x.kind.replace(/^Goal on .*/, "Goal").replace(/(, \d+% odds)$/, "<em>$1</em>"), name: /^Goal/.test(x.kind) ? x.name : "" })); if (g.sa) list.push({ c: "var(--fog)", kind: "Saves", name: `${g.sv} of ${g.sa}`, note: "" });
      const row = (list.length ? list : [{ c: "var(--fog)", kind: DONE(n.g) ? "" : "No shots yet", name: "", note: "" }]).map((x) => `<span style="--k:${x.c}"><small>${x.kind}</small>${x.name ? `<b>${h(x.name)}</b>` : ""}<i>${x.note}</i></span>`).join(""); if (d.row === row && d.wide === wide && d.n === n.shots.length) return;
      const m = list.length, was = d.slide && d.row === row ? d.slide.currentTime : 0; if (d.row && d.row !== row) run(box, "new"); d.row = row; d.wide = wide; d.n = n.shots.length; if (d.slide) d.slide.cancel(); d.slide = null; box.innerHTML = `${own(n, g)}<span class="ro"><span>${row}${m > 1 ? row.slice(0, row.indexOf("</span>") + 7) : ""}</span></span>`; if (calm || m < 2) return;
      const k = [], hold = 3600; for (let j = 0; j < m; j++) k.push({ transform: `translateY(${(-j * 100) / (m + 1)}%)`, offset: j / m }, { transform: `translateY(${(-j * 100) / (m + 1)}%)`, offset: (j + .88) / m, easing: "cubic-bezier(.6,0,.2,1)" }); k.push({ transform: `translateY(${(-m * 100) / (m + 1)}%)`, offset: 1 });
      d.slide = q(".ro", box).firstChild.animate(k, { duration: m * hold, iterations: Infinity }); d.slide.currentTime = was || (N.indexOf(n) * 790 + i * 1700) % 3000; }); }); return; }
    tiles.forEach((t, id) => {
      const box = q(".tk", t.e), n = N.find((x) => x.id === id); if (!box || !n) return; const mine = l.filter((x) => x.n.id === id), sv = ON(n.g) || DONE(n.g) ? n.all.filter((g) => g.name && g.sa).map((g) => ({ id: "", c: "var(--fog)", kind: "Saves", name: short(g.name), note: `${g.sv} of ${g.sa}`, to: `data-p="${g.id}" data-of="${id}"` })) : [];
      const list = mine.slice(0, 12).concat(sv); t.e.classList.toggle("tks", !!list.length); if (!list.length) { box.innerHTML = t.row = ""; return; }
      const rail = box.firstChild || box.appendChild(document.createElement("span")), row = list.map((x) => `<span ${x.to} style="--k:${x.c}"><small>${x.kind}</small><b>${h(x.name)}</b><i>${x.note}</i></span>`).join(""), wide = box.clientWidth; if (!wide || (t.row === row && t.wide === wide)) return;
      const fresh = list[0].id !== t.led, was = t.slide && !fresh ? t.slide.currentTime : 0; if (fresh && mine[0] && mine[0].fresh) run(box, "new"); t.row = row; t.wide = wide; t.led = list[0].id; if (t.slide) t.slide.cancel(); t.slide = null; rail.innerHTML = row; const old = q("svg", box); if (old) old.remove(); box.insertAdjacentHTML("beforeend", pulse(n)); if (calm) return;
      // one moment at a time: each holds, then the next slides up; the games take turns so the wall never jumps all at once
      const m = list.length, hold = 3600, k = []; rail.innerHTML = row + row.slice(0, row.indexOf("</span>") + 7); if (m < 2) return; for (let i = 0; i < m; i++) k.push({ transform: `translateY(${(-i * 100) / (m + 1)}%)`, offset: i / m }, { transform: `translateY(${(-i * 100) / (m + 1)}%)`, offset: (i + .88) / m, easing: "cubic-bezier(.6,0,.2,1)" }); k.push({ transform: `translateY(${(-m * 100) / (m + 1)}%)`, offset: 1 });
      t.slide = rail.animate(k, { duration: m * hold, iterations: Infinity }); t.slide.currentTime = was || (N.indexOf(n) * 790) % 2800; if (t.e.matches(":hover,:focus-visible")) t.slide.pause();
    });
  }
  if (FACES) for (const [e, f] of [["mouseover", "pause"], ["focusin", "pause"], ["mouseout", "play"], ["focusout", "play"]]) q("#znWall").addEventListener(e, (v) => { const b = v.target.closest(".zn-t"), t = b && !b.contains(v.relatedTarget) && [...tiles.values()].find((x) => x.e === b); if (t && t.slide) t.slide[f](); if (t && t.duo) t.duo.forEach((d) => d.slide && d.slide[f]()); });
  const more_ = (b, k, n, shown) => { const open = more === k; b.hidden = !open && n <= shown; b.setAttribute("aria-expanded", open); set(b, open ? "Show Less" : `Show All ${n}`); };
  let page = 0, turnAt = Date.now();
  function turn(step, to) {
    const V = ["#znRank", "#znSaves", "#znHeat"].map((x) => q(x)).filter((e) => e.childElementCount > 1); q("#znSide").dataset.more = more; q("#znStats").hidden = !V.length; if (!V.length) return;
    if (step || to != null) turnAt = Date.now(); page = to != null ? to : (page + step) % V.length; if (page >= V.length) page = 0;
    root.querySelectorAll("#znStats .v").forEach((e) => e.classList.toggle("on", e === V[page]));
    const len = V[page].querySelectorAll("button:not(.zn-l)").length; q("#znSide").dataset.more = more; more_(q("#znStatMore"), "stats", len, SHORT);
    if (set(q("#znTurn"), V.length > 1 ? V.map((e, i) => `<button type="button" data-turn="${i}" aria-label="${e.querySelector("h2").firstChild.textContent}"><i></i></button>`).join("") : "") || step || to != null) q("#znTurn").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === page));
  }
  setInterval(() => {
    if (document.hidden || calm) return; const s = q("#znSide"); if (s.hidden || on) return;
    const box = q("#znAlerts"); if (box.scrollHeight > box.clientHeight + 4 && !box.matches(":hover,:focus-within")) { const f = box.firstElementChild; f.animate([{ marginTop: 0 }, { marginTop: `-${f.offsetHeight + 8}px`, opacity: 0 }], { duration: 500, easing: "ease-in-out" }).onfinish = () => box.append(f); }
    if (more || q("#znStats").matches(":hover,:focus-within")) turnAt = Date.now(); else if (Date.now() - turnAt > 8000) turn(1);
  }, 4000);
  // Clean with the goalies' own NHL headshots, every game in the Base frame (Goldy, 2027-01-01: "player headshots instead of jerseys", "lets use the base frames for sure"; the NHL only).
  const face = (g, iso) => { const src = mug(g, iso), none = !src || blank.has(src); return `<span class="fc${none ? " js" : ""}" style="--k:${col(g.team)}">${none ? big(g, "tile") : `<img src="${src}" alt="${h(g.name)}" referrerpolicy="no-referrer">`}</span>`; };
  root.addEventListener("error", (e) => { const i = e.target; if (i.matches && i.matches(".fc img")) { blank.add(i.getAttribute("src")); wall(N, new Map()); } else if (i.matches && i.matches("img.hs")) { const src = i.getAttribute("src"); blank.add(src); i.outerHTML = worn_.get(src + i.dataset.slot)(); } }, true);
  // the game wears the Base frame, one club's color on each side, and all of it turns to an alert's color while one is on
  const framed = (e) => { if (BOX && clean) return; const c = FACES && q(".fr", e); if (!c || !c.clientWidth) return; const s = Math.min(.27, c.clientWidth / 1500), x = 50 * s, v = (k) => e.style.getPropertyValue(k), k = e.matches(".al") && v("--k"); e.style.setProperty("--top", `${112 * s - 5}px`); e.style.setProperty("--in", `${112 * s - 5}px ${x - 3}px ${58 * s - 3}px`); A.frame(c, "deck", x, 112 * s, c.clientWidth - 2 * x, c.clientHeight - 170 * s, s, k || v("--a"), k || v("--b")); };
  function wall(N, fresh) {
    const box = q("#znWall"), cam = clean ? "clean" : over ? "plan" : "tile"; if (box.dataset.cam !== cam) { box.dataset.cam = cam; tiles.forEach((t) => t.e.remove()); tiles.clear(); } if (!N.length) { if (!on) { tiles.forEach((t) => t.e.remove()); tiles.clear(); } return; }
    N.forEach((n, i) => {
      let t = tiles.get(n.id);
      if (!t) { const e = document.createElement(BOX && clean ? "div" : "button"); if (e.type) e.type = "button"; e.className = "zn-t"; e.dataset.g = n.id; e.style.setProperty("--a", col(n.away)); e.style.setProperty("--b", col(n.home)); e.innerHTML = (FACES && clean ? '<canvas class="fr" aria-hidden="true"></canvas>' : "") + '<span class="glow"></span><span class="tag"></span><span class="h"></span><span class="pic"><span class="art"><canvas class="bg" aria-hidden="true"></canvas><canvas class="ice" aria-hidden="true"></canvas></span></span><span class="up"></span>' + (FACES && clean ? '<span class="tk" aria-hidden="true"></span>' : ""); t = { e, r: clean ? null : A.ice(q(".ice", e), cam, { calm }) }; tiles.set(n.id, t); }
      if (box.children[i] !== t.e) box.insertBefore(t.e, box.children[i] || null);
      const soon = !ON(n.g) && !DONE(n.g), [p, c] = soon ? ["", ""] : time(n.g); t.e.classList.toggle("soon", soon);
      if (BOX && clean) { duo(t, n, soon, p, c); return; }
      const one = (x, i) => { const s = start(n.g, i); return `<span><b>${x.name ? h(short(x.name)).replace(/^\S\. /, "<u>$&</u>") : x.team}</b>${clean ? (FACES && soon && s ? `<small>${due(s)}</small>` : "") : soon ? `<small>${due(s)}</small>` : `<strong>${x.sv}</strong>`}</span>`; }, due = (s) => (s ? (s.sure ? "Confirmed" : "Expected") : LG ? "" : "TBD");
      // Clean: the two jerseys in every panel, before, during and after a game, with nothing under them once the game starts; before it, who is starting (Goldy, 2026-12-30)
      const worn = (x, i) => FACES && clean ? face(x, n.g.start) : `<span>${head(x, "tile")}${clean && soon && (start(n.g, 0) || start(n.g, 1)) ? `<small class="k">${start(n.g, i) ? due(start(n.g, i)) : "&nbsp;"}</small>` : ""}</span>`;
      set(q(".h", t.e), `${one(n.a, 0)}<span class="m"><strong>${soon ? clock(n.g.start).replace(/ ?([AP]M)/, "<i>$1</i>") : `${n.g.as}–${n.g.hs}`}</strong><small>${soon ? other(n.g.start) : `${p} ${c}`}</small></span>${one(n.b, 1)}`);
      set(q(".up", t.e), soon || clean ? worn(n.a, 0) + worn(n.b, 1) : ""); t.lit = [soon ? 0 : DONE(n.g) ? Math.max(3, n.g.period || 3) : n.g.period || 1, Math.max(3, n.g.period || 3)].map((x) => Math.min(x, 4)).concat(!soon && !DONE(n.g) && !n.g.break); if (!soon && !clean) { A.dress(q(".bg", t.e), cam, { a: ICE, b: ICE, home: paint(n.home) }); t.r.show(n.shots, fresh.get(n.id), false, tones(n)); }
    });
    tiles.forEach((t, id) => { if (!N.some((n) => n.id === id)) { t.e.remove(); tiles.delete(id); } });
    if (reeled && !tiles.has(reeled)) shutReel();
    // columns that fill the space with room between the panels, then the biggest sheet that fits under the names
    const gap = phone ? 12 : N.length > 12 ? 18 : 26, bw = box.clientWidth - gap * 2, bh = box.clientHeight - gap * 2, low = phone ? (clean ? 186 : 176) : FACES && clean ? 112 : 146;
    const fit = (c) => { const r = Math.ceil(N.length / c), w = (bw - gap * (c - 1)) / c, t = Math.max(low, phone ? 0 : Math.min((bh - gap * (r - 1)) / r, w * (clean ? .66 : .78))); return { c, r, w, t, art: (clean ? Math.min(w, t * 1.7) : Math.min(w * (over ? .92 : .95), (t - (phone ? 74 : 100) - (over ? 10 : 0)) / (over ? 1 / ZONE_ARENA.sheet.plan : .3))) * (!phone && r * (low + gap) > bh + gap + 1 ? .5 : 1) }; };
    const best = phone ? fit((clean || N.some((n) => !ON(n.g) && !DONE(n.g))) && box.clientWidth < 480 ? 1 : 2) : [1, 2, 3, 4, 5].filter((c) => c <= Math.max(2, N.length)).map(fit).sort((a, b) => b.art - a.art || a.r - b.r)[0], u = Math.min(best.w, best.t * 1.7) / 100;
    box.style.cssText = `--cols:${best.c};--gap:${gap}px;--row:${Math.floor(best.t)}px;--art:${Math.round(best.art)}px;--u:${u.toFixed(3)}px`;
    tiles.forEach((x) => { if (x.r) x.r.draw(); framed(x.e); if (x.duo) return; const w = x.e.offsetWidth, t = x.e.offsetHeight; if (w) set(q(".glow", x.e), hud(w, t, x.e.style.getPropertyValue("--a"), x.e.style.getPropertyValue("--b"), ...x.lit)); });
  }

  /* ---------- one goalie: the attacking end at its real size, in feet. NHL: 85 wide, corners 28, goal line 11 out, blue line 64 from the goal line ---------- */
  // the SHL's end, blue line to boards: 30 m wide, corners 8.5 m, goal line 4 m out, blue line 22.86 m from the boards, dots 6 m out and 7 m across, circles 4.5 m (sources: zone-rink.js and the arena's own notes)
  const SHL_HALF = `<defs><clipPath id="znHalf"><path d="M0 0H98.43V47.11A27.89 27.89 0 0 1 70.54 75H27.89A27.89 27.89 0 0 1 0 47.11Z"/></clipPath></defs><g clip-path="url(#znHalf)" fill="none"><path d="M0 0H98.43V75H0Z" fill="#152126"/><path d="M0 .5H98.43" stroke="#4d86d8"/><path d="M0 61.88H98.43" stroke="#d2564f" stroke-width=".3"/>
    <g stroke="#d2564f" stroke-width=".25" opacity=".75">${[26.25, 72.18].map((x) => `<circle cx="${x}" cy="42.19" r="14.76"/><circle cx="${x}" cy="42.19" r=".98" fill="#d2564f"/>${[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => `<path d="M${x + a * .74} ${42.19 + b * 5.91}V${42.19 + b * 1.97}H${x + a * 3.69}M${x + a * 14.5} ${42.19 + b * 2.79}H${x + a * 16.73}"/>`).join("")}`).join("")}<path d="M38.06 61.88 35.11 75M60.37 61.88 63.32 75"/></g>
    <g transform="translate(6.71 -2.12)"><path d="M38.5 64V59.5A6 6 0 0 1 46.5 59.5V64Z" fill="#5aa9e644" stroke="#d2564f" stroke-width=".25"/><path d="M39.5 64V66A1.6 1.6 0 0 0 41 67.3H44A1.6 1.6 0 0 0 45.5 66V64Z" fill="#ffffff22" stroke="#ff6d63" stroke-width=".45"/></g></g><path d="M0 0V47.11A27.89 27.89 0 0 0 27.89 75H70.54A27.89 27.89 0 0 0 98.43 47.11V0" fill="none" stroke="#8ea0a6" stroke-width=".5"/>`;
  const SHEET = ZONE_ARENA.sheet, HALF = LG && LG.key === "shl" ? SHL_HALF : `<defs><clipPath id="znHalf"><path d="M0 0H85V47A28 28 0 0 1 57 75H28A28 28 0 0 1 0 47Z"/></clipPath></defs><g clip-path="url(#znHalf)" fill="none"><path d="M0 0H85V75H0Z" fill="#152126"/><path d="M0 .5H85" stroke="#4d86d8"/><path d="M0 64H85" stroke="#d2564f" stroke-width=".3"/>
    <g stroke="#d2564f" stroke-width=".25" opacity=".75">${[20.5, 64.5].map((x) => `<circle cx="${x}" cy="44" r="15"/><circle cx="${x}" cy="44" r="1" fill="#d2564f"/>${[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => `<path d="M${x + a * 2} ${44 + b * 4.75}V${44 + b * .75}H${x + a * 5}M${x + a * 14.8} ${44 + b * 2.8}H${x + a * 16.9}"/>`).join("")}`).join("")}<path d="M31.5 64 28.5 75M53.5 64 56.5 75"/></g>
    <path d="M38.5 64V59.5A6 6 0 0 1 46.5 59.5V64Z" fill="#5aa9e644" stroke="#d2564f" stroke-width=".25"/><path d="M39.5 64V66A1.6 1.6 0 0 0 41 67.3H44A1.6 1.6 0 0 0 45.5 66V64Z" fill="#ffffff22" stroke="#ff6d63" stroke-width=".45"/></g><path d="M0 0V47A28 28 0 0 0 28 75H57A28 28 0 0 0 85 47V0" fill="none" stroke="#8ea0a6" stroke-width=".5"/>`;
  function solo(g, n) {
    const s = g.s.filter((x) => x.x != null), end = Math.max(3600, ...g.s.map((x) => x.s + 60));
    const dots = s.map((x, i) => { const c = `var(${x.goal ? "--ga" : "--sv"})`, now = i === s.length - 1; return `<circle cx="${x.y + SHEET.W}" cy="${Math.max(1.4, x.x - SHEET.L + 75)}" r="${.75 + Math.min(1.7, x.xg * 5)}" fill="${c}" fill-opacity="${now || x.goal ? 1 : .5}"${now ? ' stroke="#fff" stroke-width=".35"' : ""}/>`; }).join("");
    const st = [[g.sv, "Saves"], [g.ga, "Goals Against"], ...(LG ? [[g.sa, "Shots Against"]] : [[pct(g.sv, g.sa), "Save Percentage"], [g.x == null ? "–" : g.x.toFixed(1), "Expected Goals Against"]]), [g.run ?? "–", "Saves in a row"], ...(LG ? [] : [[s.filter((x) => x.xg >= .15).length, "High Quality shots"]])];
    set(q("#znOne"), `<div class="l"><svg viewBox="0 0 ${SHEET.W * 2} 75" role="img" aria-label="Where ${h(g.name)}'s shots came from">${HALF}${dots}</svg><p class="zn-k"><i class="sv"></i>Save<i class="ga"></i>Goal${LG ? "" : "<span>Bigger dot, harder chance</span>"}</p></div>
      <div class="r"><div class="hd"><span class="j">${head(g, "one")}</span><div><h2>${h(short(g.name))}</h2><p>${n.away} ${n.g.as}, ${n.home} ${n.g.hs}, ${status(n.g)}</p><button type="button" class="zn-b" data-g="${n.id}">Back to the game</button><button type="button" class="zn-b sh" data-share>Share</button></div></div>
      <p class="up">${LG ? `<strong>${pct(g.sv, g.sa)}</strong>Save Percentage` : `<strong class="${tone(g.up)}">${sg(g.up)}</strong>Goals Saved Above Expected`}</p><dl>${st.map(([a, b]) => `<div><dd>${a}</dd><dt>${b}</dt></div>`).join("")}</dl>
      <svg class="pulse" viewBox="0 0 600 70" preserveAspectRatio="none" role="img" aria-label="Every shot through the game${LG ? "" : ", taller for a harder chance"}"><path d="M0 69H600${[1200, 2400, 3600].filter((p) => p < end).map((p) => `M${(p / end) * 600} 0V70`).join("")}" stroke="#3b494f" vector-effect="non-scaling-stroke"/>${g.s.map((x) => `<path d="M${(x.s / end) * 600} 69V${69 - Math.max(3, Math.min(1, (x.xg ?? .02) / .4) * 66)}" stroke="var(${x.goal ? "--ga" : "--sv"})" stroke-width="${x.goal ? 4 : 2.4}" vector-effect="non-scaling-stroke"/>`).join("")}</svg>
      ${g.ga ? `<ol>${g.s.filter((x) => x.goal).map((x) => `<li><span>${at(x)}</span><b>${h(short(x.by))}</b>${x.xg == null ? "" : `<span>${chance(x)}</span>`}${x.clip ? `<a href="${h(x.clip)}" target="_blank" rel="noopener" aria-label="Watch ${h(x.by)}'s goal on NHL.com">Watch</a>` : ""}</li>`).join("")}</ol>` : ""}</div>`);
  }

  /* ---------- Replay the Night: every game from the opening faceoff together, in about two minutes ---------- */
  const replayed = () => re.list.map(({ g, r }) => {
    const t = re.t, over = t >= g.end, p = Math.min(Math.floor(t / 1200) + 1, Math.ceil(g.end / 1200)), left = Math.max(0, p * 1200 - t - (p > 3 ? 900 : 0));
    return { ...g, state: over ? "FINAL" : "LIVE", as: over ? g.as : r.goals.filter((x) => !x.home && x.s <= t).length, hs: over ? g.hs : r.goals.filter((x) => x.home && x.s <= t).length, period: p, type: p > 3 ? "OT" : "REG", break: false, clock: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, read: { ...r, shots: r.shots.filter((x) => x.s <= t) } };
  });
  const clear = () => { had.clear(); had2.clear(); on = 0; one = 0; picked = null; keepAddress(); };
  async function replay() {
    if (re) { clearInterval(re.tick); re = null; clear(); draw(); return poll(); }
    const b = q("#znReplay"); b.disabled = true;
    try {
      let list = (off ? off.games.filter((g) => DONE(g) && g.read).map((g) => ({ g, r: g.read })) : games.filter((g) => DONE(g) && plays.has(g.id)).map((g) => ({ g, r: plays.get(g.id) }))), date = off ? off.date : day;
      if (!list.length && !off && !LG) { const d = Object.keys(DAYS).sort().filter((x) => x < today() && DAYS[x].some((g) => g[4] != null)).pop(), n = d && d > window.IMPACT.last.date ? { date: d, ids: DAYS[d].filter((g) => g[4] != null).map((g) => g[0]) } : window.IMPACT.last; date = n.date; list = (await Promise.all(n.ids.map((id) => read(`/game/${id}`).then((j) => ({ g: { id, away: j.awayTeam.abbrev, home: j.homeTeam.abbrev, as: j.awayTeam.score, hs: j.homeTeam.score, start: j.startTimeUTC, last: (j.gameOutcome || {}).lastPeriodType }, r: ready(LIVE_READ.game(j), id) })).catch(() => null)))).filter(Boolean); }
      list = list.filter((x) => x.r.shots.length); if (!list.length) throw new Error("no games");
      list.forEach((x) => { x.g = { ...x.g, end: x.g.last && x.g.last !== "REG" ? Math.max(3660, ...x.r.shots.map((s) => s.s), ...x.r.goals.map((s) => s.s)) : 3600 }; });
      clearTimeout(timer); re = { t: 0, list, date, end: Math.max(...list.map((x) => x.g.end)) }; clear();
      re.tick = setInterval(() => { if (document.hidden) return; re.t = Math.min(re.end, re.t + 15); draw(); if (re.t >= re.end) clearInterval(re.tick); }, 500); draw();
    } catch (e) { q("#znState").removeAttribute("data-day"); q("#znState").textContent = "The replay isn't loading. Try again in a minute."; q("#znState").was = ""; }
    b.disabled = false;
  }

  /* ---------- the calendar (Goldy, 2026-12-31): five days at a time, two back and two ahead to start, from schedule-data.js. A past night reads each game's plays when it is opened; tonight keeps its live feed ---------- */
  const DAYS = (LG ? YEAR : window.SCHEDULE || {}).days || {}, ENDS = Object.keys(DAYS).sort(), seen = new Map(); let cal = "";   // cal: the day in the middle of the strip, "" when it is closed
  const shift = (d, n) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }, hockeyDay = () => new Date(Date.now() - 288e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" }), today = () => day || hockeyDay()   /* a new day starts at 8:00 AM Eastern (Goldy, 2027-01-01) */, within = (d) => (d < ENDS[0] ? ENDS[0] : d > ENDS[ENDS.length - 1] ? ENDS[ENDS.length - 1] : d);
  const dated = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("en-US", o);
  function days() {
    const e = q("#znDays"), b = q("#znCal"); b.hidden = !ENDS.length; b.setAttribute("aria-expanded", !!cal); e.hidden = !cal; root.toggleAttribute("data-days", !!cal); if (!cal) return;
    const cur = off ? off.date : today(), now = LG ? LG.today() : today(), arrow = (n, d, t) => `<button type="button" data-step="${n}" aria-label="${t}"${n < 0 ? (shift(cal, -2) <= ENDS[0] ? " disabled" : "") : shift(cal, 2) >= ENDS[ENDS.length - 1] ? " disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
    set(e, arrow(-5, "M14.500 6l-6 6 6 6", "Earlier days") + [-2, -1, 0, 1, 2].map((i) => { const d = shift(cal, i), n = d === day ? games.length : (DAYS[d] || []).length; return `<button type="button" data-day="${d}" aria-pressed="${d === cur}"><b>${d === now ? "Today" : dated(d, { weekday: "short" })}</b><span>${dated(d, { month: "short", day: "numeric" })}</span><small>${n ? `${n} game${n > 1 ? "s" : ""}` : "No games"}</small></button>`; }).join("") + arrow(5, "M9.500 6l6 6-6 6", "Later days") + `<label title="Pick any day"><span>Pick a Day</span><input type="date" aria-label="Pick any day" min="${ENDS[0]}" max="${ENDS[ENDS.length - 1]}" value="${cur}"></label>`);
  }
  async function pick(d) {
    if (re) { clearInterval(re.tick); re = null; }
    const mineDay = off = !d || d === today() ? null : { date: d, games: (DAYS[d] || []).filter((g) => TEAMS[g[1]] && TEAMS[g[2]]).map(([id, away, home, start, as, hs, last]) => seen.get(id) || { id, away, home, start, state: as == null ? "FUT" : "OFF", as: as || 0, hs: hs || 0, last, period: 3 }) };
    clear(); q("#znAlerts").seen = 0; draw(); if (!off) return poll();
    await Promise.all(mineDay.games.filter((g) => !g.read && (DONE(g) || Date.parse(g.start) < Date.now())).map(async (g) => {
      try { if (LG) { const x = await LG.game(read, g); if (DONE({ ...g, ...x.g })) seen.set(g.id, Object.assign(g, x.g, { read: ready(x.r, g.id) })); return; }
        const p = await read(`/game/${g.id}`), r = { ...ready(LIVE_READ.game(p), g.id), bell: BELL && BELL.plays(p, FIRSTS) }, o = p.periodDescriptor || {}; if (!["OFF", "FINAL"].includes(p.gameState)) return;
        Object.assign(g, { read: r, state: "OFF", as: p.awayTeam.score ?? g.as, hs: p.homeTeam.score ?? g.hs, period: o.number || 3, last: (p.gameOutcome || {}).lastPeriodType || o.periodType || g.last }); seen.set(g.id, g); } catch (e) { /* the final score still shows; picking the day again tries again */ }
    }));
    if (off === mineDay && !re) { had.clear(); had2.clear(); draw(); }
  }
  q("#znDays").addEventListener("change", (e) => { const d = e.target.value; if (d && e.target.validity.valid) { cal = d; pick(d); } });
  q("#znDays").addEventListener("click", (e) => { const i = e.target.closest("label") && q("#znDays input"); if (i && i.showPicker) { e.preventDefault(); try { i.showPicker(); } catch (x) { i.focus(); } } });

  /* ---------- TV Mode: nothing but the games, moving between the wall and the biggest moment by itself ---------- */
  let awake = null, beat = 0;
  async function television(go) {
    tv = go; root.classList.toggle("tv", go); q("#znTV").ariaLabel = q("#znTV").title = go ? "Leave TV mode" : "TV mode"; q("#znTV").setAttribute("aria-pressed", go); clearInterval(beat);
    if (go) { off = null; cal = ""; on = 0; one = 0; tvAt = Date.now() + 3e4; beat = setInterval(() => re || draw(), 5000); try { await document.documentElement.requestFullscreen(); } catch (e) { /* phones without it still get the clean view */ } try { awake = await navigator.wakeLock.request("screen"); } catch (e) { /* the screen may dim */ } }
    else { if (document.fullscreenElement) document.exitFullscreen(); if (awake) awake.release(); awake = null; }
    draw();
  }
  let still = 0; const stir = () => { root.classList.add("stir"); clearTimeout(still); still = setTimeout(() => root.classList.remove("stir"), 3000); }; addEventListener("mousemove", stir); addEventListener("keydown", stir); addEventListener("touchstart", stir, { passive: true });   // the bar shows only while someone is moving
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && tv) television(false); });

  /* ---------- the controls ---------- */
  const keepAddress = () => history.replaceState(null, "", location.pathname + (LG ? `?league=${LG.key}` : "") + (off ? `${LG ? "&" : "?"}date=${off.date}` : "") + (on ? `#${on}` : ""));
  const go = (id, p = 0) => { if (id !== on || p) picked = null; on = id; one = p; tvAt = Date.now() + 3e4; keepAddress(); draw(); if (phone) q("#znIn").scrollTo({ top: 0 }); };
  root.addEventListener("click", (e) => {
    // the NHL's video opens in a small window over the game; without one (phones) the link opens as usual
    const a = e.target.closest("#znShot a,#znOne li a,#znReel .ri"); if (a && !phone) { const w = window.open(a.href, "goalieclip", "popup,width=1080,height=720"); if (w) { w.opener = null; e.preventDefault(); } return; }
    if (!q("#znSet").hidden && !e.target.closest("#znSet,#znGear")) settings(false);
    const b = e.target.closest("button"); if (!b) { const x = e.target.classList.contains("ice") && under(e); if (x) open(x); else if (!e.target.closest("#znShot")) { picked = null; card(); } return; }
    if (b.id === "znShut") { settings(false); return q("#znGear").focus(); } if (b.id === "znGear") return settings(q("#znSet").hidden); if ("club" in b.dataset) return choose({ team: b.dataset.club });
    if (b.id === "znCal") { if (cal && !on && !root.dataset.tool && !root.dataset.play) { cal = ""; return off ? pick("") : draw(); } if (!cal) cal = within(off ? off.date : today()); return go(0); }
    if (b.dataset.day) return pick(b.dataset.day); if (b.dataset.step) { cal = within(shift(cal, +b.dataset.step)); return draw(); }
    if (b.id === "znReplay") return replay(); if (b.id === "znTV") return television(!tv);
    if (b.dataset.more) { more = more === b.dataset.more ? "" : b.dataset.more; draw(); return turn(0, page); }
    if (b.dataset.turn) return turn(0, +b.dataset.turn); if (b.dataset.cam) { const c = b.dataset.cam; if (c === "clean") { clean = true; over = false; picked = null; if (on) return go(0); return draw(); } if (!on) clean = false; over = c === "over"; picked = null; return draw(); } if ("shut" in b.dataset) { picked = null; return card(); }
    if (b.id === "znPop") return void window.open(location.href, "goaliezone", "popup,width=1440,height=900");
    let { g, p, s, of } = b.dataset; const row = s && e.detail && b.closest(".tl"); if (row) s = [...row.querySelectorAll("button")].map((x) => { const r = x.getBoundingClientRect(); return [Math.abs(e.clientX - r.left - r.width / 2), x.dataset.s]; }).sort((x, y) => x[0] - y[0])[0][1];   // goals close together: the nearest one
    if (s) { const n = N.find((x) => x.id === +of), x = n && n.shots.find((y) => y.key === s); if (x) { if (on !== +of || one) go(+of); open(x, true); } }
    else if (p) go(of ? +of : on, +p); else if (g != null) go(+g);
  });
  // the glimmer (Goldy, 2026-12-31): a streak of light runs across an icon when you point at it and when you turn it on. A white copy of the icon shows through a moving slit (zone.css)
  const ICONS = "#znBar button,#znMore button,#znEnd :is(button,a),#znDays [data-step]", glimmer = (b) => { const i = b && !calm && b.querySelector(":scope>svg"); if (!i) return; b.querySelectorAll(".gl").forEach((x) => x.remove()); const g = document.createElement("i"), r = i.getBoundingClientRect(), o = b.getBoundingClientRect(); g.className = "gl"; g.append(i.cloneNode(true)); g.style.cssText = `left:${(r.left - o.left) / K}px;top:${(r.top - o.top) / K}px`; g.addEventListener("animationend", () => g.remove()); b.append(g); };
  root.addEventListener("pointerover", (e) => { const b = e.pointerType !== "touch" && e.target.closest(ICONS); if (b && !b.contains(e.relatedTarget)) glimmer(b); });
  root.addEventListener("click", (e) => { const b = e.target.closest(ICONS); if (b) requestAnimationFrame(() => glimmer(b.isConnected ? b : null)); });
  const views = () => (over ? cams.map((r, i) => [r, q(`#znOver .${"ab"[i]} .ice`)]) : [[feed, q("#znFeed .ice")]]), under = (e) => { const v = views().find(([, c]) => c === e.target); return v && v[0].near(e.clientX, e.clientY); };
  q("#znGame").addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; const x = e.target.classList.contains("ice") ? under(e) : null; views().forEach(([r, c]) => { r.hover(x && c === e.target ? x : null); c.style.cursor = x && c === e.target ? "pointer" : ""; }); });
  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (!q("#znSet").hidden) { settings(false); q("#znGear").focus(); } else if (picked) { picked = null; card(); } else if (tv) television(false); else if (one) go(on); else if (on) go(0); });
  addEventListener("hashchange", () => { const h = location.hash.slice(1); if (/^\d*$/.test(h)) go(+h); });   // a toolkit's link is for zone-tools.js
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearTimeout(timer); else if (Date.now() - when > 1e4) poll(); else next(); });
  // the GRP mark is a button until the GRP site is live (tools/build_goaliezone.py), and opens its picture over everything
  const grp = q("#znGRP"), promo = document.getElementById("znPromo");
  if (grp.tagName === "BUTTON") {
    grp.onclick = () => promo.showModal(); promo.onclick = () => promo.close();
    addEventListener("keydown", (e) => { if (promo.open && e.key === "Escape") e.stopImmediatePropagation(); }, true); // Escape closes only the picture
  }
  /* Patch Notes (Goldy, 2027-01-01): GoalieZone's own, from nhl/patch-notes.md */
  const notes = document.getElementById("znNotes");
  q("#znNews").onclick = async () => {
    notes.showModal(); const box = notes.querySelector("div"); if (box.childElementCount) return;
    try {
      const t = await fetch(new URL("nhl/patch-notes.md", HERE), { cache: "no-cache" }).then((r) => { if (!r.ok) throw 0; return r.text(); }), bold = (s) => h(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
      box.innerHTML = t.replace(/<!--[\s\S]*?-->/g, "").split(/^## /m).slice(1).map((d) => { const [name, ...l] = d.trim().split("\n"); return `<section><h3>${h(name)}</h3><ul>${l.filter((x) => x.startsWith("- ")).map((x) => `<li>${bold(x.slice(2))}</li>`).join("")}</ul></section>`; }).join("");
    } catch (e) { box.textContent = "The notes aren't loading. Try again in a minute."; }
  };
  notes.onclick = (e) => { if (e.target === notes || e.target.closest("button")) notes.close(); };
  addEventListener("keydown", (e) => { if (notes.open && e.key === "Escape") e.stopImmediatePropagation(); }, true);
  let sized = 0; addEventListener("resize", () => { clearTimeout(sized); sized = setTimeout(() => { stage(); draw(); settings(); }, 120); });
  if (window.opener || window.name === "goaliezone" || !matchMedia("(hover:hover)").matches) q("#znPop").hidden = true;
  const again = location.hash === "#replay", asked = new URLSearchParams(location.search).get("date"), game = on; stage(); draw(); await poll(); if (again) return replay();
  if (/^\d{4}-\d\d-\d\d$/.test(asked || "") && DAYS[asked] && asked !== today()) { cal = asked; pick(asked); if (game) go(game); }
})();
