/* More leagues on the GoalieZone (Goldy, 2027-01-01: "SHL first for sure"). NHL is the page as it always was; picking another league reloads the page with that
   league's own reader below, which turns its feed into the same shots and goalies that live-read.js gives for the NHL.
   HIDDEN while LIVE is false: open the page once with ?leagues to see the switch in that browser, and with ?leagues=off to put it away.
   A reader has:  night(read)     the day on screen: { day, games: [{ id, state, start, away, home, as, hs, last }] }
                  game(read, g)   one game: { g: what changed about the game, r: { goalies, shots, goals } }
   No expected goals here yet: the NHL's model doesn't fit another league, so without `model` the page shows Save Percentage where it would show GSAx. */
(() => {
  const LIVE = false, KEY = "goaliezone-league", box = document.getElementById("znRail"), ask = new URLSearchParams(location.search);
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* private windows start on the NHL */ } return null; };
  if (ask.has("leagues")) store(KEY + "-preview", ask.get("leagues") === "off" ? null : "1");

  /* ---------- SHL: shl.se's own feed, through our relay (/shl/night, /shl/game/<id>) ----------
     Checked on Frölunda v Linköping, 2025-09-13: shots, saves and goals for both goalies match the official box score.
     A shot's goalSection is where it went: 1 to 9 on goal, 0 wide, -3 blocked. Its spot is in tenths of a meter from the middle of the goal line.
     An SHL rink is 60 x 30 m, so a shot is placed on our drawing by the lines (goal line, dots, blue line, boards), and its distance is the real one */
  const num = (id) => (/^[a-z0-9]{10}$/.test(id) ? parseInt(id, 36) : null), uuid = (n) => n.toString(36).padStart(10, "0");   // the page's game ids are numbers; this goes both ways without losing anything
  const between = (v, marks) => { let i = 1; while (i < marks.length - 1 && v > marks[i][0]) i++; const [a, b] = marks[i - 1], [c, d] = marks[i]; return b + (v - a) / (c - a) * (d - b); };
  const OUT = [[-40, 100], [0, 89], [60, 69], [188.6, 25], [331.4, -25], [520, -89], [560, -100]], ACROSS = [[0, 0], [70, 22], [150, 42.5]], FT = 3.048;
  const secs = (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }, name = (p) => `${p.firstName || ""} ${p.familyName || ""}`.trim();
  const SHL = {
    name: "SHL", full: "Swedish Hockey League",
    // [name, sweater, trim, its color on a dark page]. Hex values from teamcolorcodes.com; Brynäs's gold is from its logo (logotyp.us). Djurgården (blue, yellow) and Björklöven (green, yellow): no published hex found, so the shade was picked to fit the colors
    clubs: { BIF: ["Brynäs", "#000000", "#F3C644", "#F3C644"], DIF: ["Djurgården", "#1B3F8B", "#FFD200", "#4F7FDB"], FBK: ["Färjestad", "#009B5E", "#FFD121", "#00B46E"], FHC: ["Frölunda", "#00573F", "#C8102E", "#1E9A74"], HV71: ["HV71", "#0C2950", "#FCD213", "#FCD213"], IFB: ["Björklöven", "#00703C", "#FFD200", "#21A562"], LHC: ["Linköping", "#003690", "#B4C9E8", "#5B8BE8"], LHF: ["Luleå", "#1D1D1B", "#E30613", "#E30613"], MIF: ["Malmö", "#000000", "#ED1C24", "#ED1C24"],
      "ÖRE": ["Örebro", "#000000", "#ED1737", "#F0465E"], RBK: ["Rögle", "#118235", "#F8B30A", "#25A84F"], SKE: ["Skellefteå", "#000000", "#FFC323", "#FFC323"], TIK: ["Timrå", "#EB2B2E", "#264FA6", "#EB2B2E"], VLH: ["Växjö", "#013A80", "#F37835", "#F37835"] },
    async night(read) {
      const { last, next } = await read("/shl/night"), now = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Stockholm" }), days = [last, next].filter((d) => d && d.date && (d.games || []).length);
      // today's games, finished or not; on a day without any, the last ones played
      const on = days.filter((d) => d.date === now), pick = on.length ? on : days.slice(0, 1), seen = new Map();
      pick.forEach((d) => d.games.forEach((x) => { const id = num(x.uuid), a = x.awayTeamInfo || {}, h = x.homeTeamInfo || {}, code = (t) => (t.names || {}).code || t.code; if (!id || !code(a) || !code(h)) return;
        const done = /^post/.test(x.state), soon = !done && Date.parse(x.startDateTime) > Date.now(); seen.set(id, { id, state: done ? "OFF" : soon ? "FUT" : "LIVE", start: x.startDateTime, away: code(a), home: code(h), as: +a.score || 0, hs: +h.score || 0, shots: 0, period: done ? 3 : 1, last: x.shootout ? "SO" : x.overtime ? "OT" : "REG" }); }));
      return { day: pick.length ? pick[0].date : now, games: [...seen.values()].sort((a, b) => (a.start < b.start ? -1 : 1)) };
    },
    async game(read, g) { const { over, plays } = await read(`/shl/game/${uuid(g.id)}`); return SHL.turn(over, plays, g); },
    turn(over, plays, g) {
      // the shootout's period is the word "shootout", not a number: it says how the game ended and counts for nobody's numbers
      const so = (plays || []).some((e) => e.period === "shootout"), list = (plays || []).filter((e) => e.type !== "period" && Number.isInteger(e.period) && secs(e.time) != null).map((e) => ({ ...e, s: (e.period - 1) * 1200 + secs(e.time), home: +((e.eventTeam || {}).place === "home") })).sort((a, b) => a.s - b.s || a.eventId - b.eventId);
      const goalies = {}, shots = [], goals = [], net = [null, null], team = (i) => (i ? g.home : g.away), keeps = list.filter((e) => e.type === "goalkeeper" && e.player);
      keeps.forEach((e) => { goalies[e.player.playerId] = { id: +e.player.playerId, name: name(e.player), no: e.player.jerseyToday || "", team: team(e.home) }; });
      [0, 1].forEach((i) => { const f = keeps.find((e) => e.home === i); if (f && f.isEntering) net[i] = +f.player.playerId; });   // a shot can share its second with the goalie's own start
      list.forEach((e) => {
        if (e.type === "goalkeeper" && e.player) { const id = +e.player.playerId; if (e.isEntering) net[e.home] = id; else if (net[e.home] === id) net[e.home] = null; return; }
        if (e.type !== "goal" && e.type !== "shot") return; const goal = e.type === "goal", by = name(e.player || {});
        if (goal) goals.push({ s: e.s, home: e.home, by, open: !!e.isEmptyNetGoal }); else if (!(e.goalSection > 0)) return;
        // on a goal the players on the ice are listed, and the goalie is the one of them we know
        const own = net[1 - e.home], saw = goal && (e.nep || []).find((p) => goalies[p.playerId]), id = e.isEmptyNetGoal ? null : saw ? +saw.playerId : own; if (!id) return;
        const s = { g: id, p: e.period, s: e.s, goal: +goal, home: 1 - e.home, x: null, by, t: "", xg: null }, X = e.locationX, Y = e.locationY;
        if (X != null && Y != null) Object.assign(s, { x: between(X, OUT), y: Math.sign(Y) * Math.min(42, between(Math.abs(Y), ACROSS)), ft: Math.hypot(X, Y) / FT });
        shots.push(s);
      });
      const t = (over || {}).time || {}, p = so ? 5 : Number.isInteger(t.period) ? t.period : (list.length ? list[list.length - 1].period : 1), gone = secs(t.periodTime), done = g.state === "OFF" || /ended|final/i.test((over || {}).state || ""), len = p < 4 || gone > 300 ? 1200 : 300, left = gone == null ? null : Math.max(0, len - gone);
      const rest = !done && !so && ((plays || []).some((e) => e.type === "period" && e.period === p && e.finished) || left === 0);
      const up = { state: done ? "OFF" : "LIVE", period: p, type: p > 4 ? "SO" : p > 3 ? "OT" : "REG", break: rest, clock: left == null ? "" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, shots: shots.length };
      if (!over && !list.length) return { g: done ? {} : { state: Date.now() - Date.parse(g.start) < 9e5 ? "FUT" : g.state }, r: { goalies, shots, goals } };   // the puck hasn't dropped
      if (done && g.last === "REG" && p > 3) up.last = p > 4 ? "SO" : "OT"; if (over && over.homeGoals != null) { up.hs = over.homeGoals; up.as = over.awayGoals; }
      return { g: up, r: { goalies, shots, goals } };
    }
  };

  const ALL = { shl: SHL }, open = LIVE || store(KEY + "-preview"), want = open ? ask.get("league") || store(KEY) || "" : "", on = ALL[want] ? want : "";
  window.ZONE_LEAGUE = on ? { ...ALL[on], key: on } : null; window.ZONE_LEAGUES = ALL;
  if (!open || !box) return;
  const e = document.createElement("div"); e.id = "znLeague"; e.setAttribute("role", "group"); e.setAttribute("aria-label", "League");
  e.innerHTML = [["", "NHL", "National Hockey League"], ...Object.entries(ALL).map(([k, l]) => [k, l.name, l.full])].map(([k, t, full]) => `<button type="button" data-league="${k}" title="${full}" aria-pressed="${k === on}">${t}</button>`).join("");
  box.querySelector(".top").after(e); document.getElementById("zone").classList.add("leagues"); if (on) document.getElementById("zone").dataset.league = on;
  e.addEventListener("click", (x) => { const b = x.target.closest("button"); if (!b) return; x.stopPropagation(); if (b.dataset.league === on) return; store(KEY, b.dataset.league || null); location.href = location.pathname + (b.dataset.league ? `?league=${b.dataset.league}` : ""); });
})();
