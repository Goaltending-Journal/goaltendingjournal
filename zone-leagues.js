/* More leagues on the GoalieZone (Goldy, 2027-01-01: "SHL first for sure"). NHL is the page as it always was; picking another league reloads the page with that
   league's own reader below, which turns its feed into the same shots and goalies that live-read.js gives for the NHL.
   Public since January 1, 2027 (Goldy). LIVE = false hides it again: then open the page once with ?leagues to see the switch in that browser, and with ?leagues=off to put it away.
   A reader has:  zone, today()   the league's own time zone and the day it is there; the days of `schedule` (build_shl_gsax.js) fill the calendar
                  night(read)     the day on screen, and any other day it read: { day, games: [{ id, state, start, away, home, as, hs, last }], days }
                  game(read, g)   one game: { g: what changed about the game, r: { goalies, shots, goals } }
   Other leagues show Save Percentage where the NHL has GSAx for a shot or a game. The SHL has season GSAx only: a list on the right, from `gsax`, with its `note` (Goldy, 2027-01-01) */
(() => {
  const HERE = document.currentScript.src, LIVE = true, KEY = "goaliezone-league", box = document.getElementById("znRail"), ask = new URLSearchParams(location.search);
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* private windows start on the NHL */ } return null; };
  if (ask.has("leagues")) store(KEY + "-preview", ask.get("leagues") === "off" ? null : "1");

  /* ---------- SHL: shl.se's own feed, through our relay (/shl/night, /shl/game/<id>) ----------
     Checked on Frölunda v Linköping, 2025-09-13: shots, saves and goals for both goalies match the official box score.
     A shot's goalSection is where it went: 1 to 9 on goal, 0 wide, -3 blocked. Its spot is in tenths of a meter from the middle of the goal line.
     The goal line is 26 m from center ice on an SHL rink (60 x 30 m, drawn at its real size by zone-rink.js), so a shot goes where it was really taken */
  const num = (id) => (/^[a-z0-9]{10}$/.test(id) ? parseInt(id, 36) : null), uuid = (n) => n.toString(36).padStart(10, "0");   // the page's game ids are numbers; this goes both ways without losing anything
  const FT = 3.048, GOAL = 260 / FT;
  const secs = (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }, name = (p) => `${p.firstName || ""} ${p.familyName || ""}`.trim();
  let file = null; const planned = () => (file ||= fetch(new URL(SHL.schedule, HERE)).then((r) => r.json()).then((j) => j.days || {}).catch(() => { file = null; return {}; }));
  const SHL = {
    num, name: "SHL", full: "Swedish Hockey League",
    // season GSAx, worked out once a day by build_shl_gsax.js with the SHL's own expected goals model. No chances for single shots or games: shl.se now records many saves right at the crease, which makes those unreliable
    gsax: "data/impact/shl-season.json", note: "The SHL changed how it records shots in September 2026. Compare this season only. Stats: SHL.se",
    // [name, sweater, trim, its color on a dark page]. Hex values from teamcolorcodes.com; Brynäs's gold is from its logo (logotyp.us). Djurgården (blue, yellow) and Björklöven (green, yellow): no published hex found, so the shade was picked to fit the colors
    clubs: { BIF: ["Brynäs", "#000000", "#F3C644", "#F3C644"], DIF: ["Djurgården", "#1B3F8B", "#FFD200", "#4F7FDB"], FBK: ["Färjestad", "#009B5E", "#FFD121", "#00B46E"], FHC: ["Frölunda", "#00573F", "#C8102E", "#1E9A74"], HV71: ["HV71", "#0C2950", "#FCD213", "#FCD213"], IFB: ["Björklöven", "#00703C", "#FFD200", "#21A562"], LHC: ["Linköping", "#003690", "#B4C9E8", "#5B8BE8"], LHF: ["Luleå", "#1D1D1B", "#E30613", "#E30613"], MIF: ["Malmö", "#000000", "#ED1C24", "#ED1C24"],
      "ÖRE": ["Örebro", "#000000", "#ED1737", "#F0465E"], RBK: ["Rögle", "#118235", "#F8B30A", "#25A84F"], SKE: ["Skellefteå", "#000000", "#FFC323", "#FFC323"], TIK: ["Timrå", "#EB2B2E", "#264FA6", "#EB2B2E"], VLH: ["Växjö", "#013A80", "#F37835", "#F37835"] },
    // a game belongs to its Swedish day, and a new day starts at 8:00 AM there (midnight in Denver), so the evening's results stay up. The zone's name takes care of summer time: the gap to North America isn't always the same
    schedule: "data/impact/shl-schedule.json", zone: "Europe/Stockholm", today: () => new Date(Date.now() - 288e5).toLocaleDateString("en-CA", { timeZone: SHL.zone }),
    async night(read) {
      const [{ last, next }, plan] = await Promise.all([read("/shl/night"), planned()]), now = SHL.today(), days = [last, next].filter((d) => d && d.date && (d.games || []).length);
      const by = {};
      days.forEach((d) => { const seen = by[d.date] = by[d.date] || new Map(); d.games.forEach((x) => { const id = num(x.uuid), a = x.awayTeamInfo || {}, h = x.homeTeamInfo || {}, code = (t) => (t.names || {}).code || t.code; if (!id || !code(a) || !code(h)) return;
        const done = /^post/.test(x.state), soon = !done && Date.parse(x.startDateTime) > Date.now(); seen.set(id, { id, state: done ? "OFF" : soon ? "FUT" : "LIVE", start: x.startDateTime, away: code(a), home: code(h), as: +a.score || 0, hs: +h.score || 0, shots: 0, period: done ? 3 : 1, last: x.shootout ? "SO" : x.overtime ? "OT" : "REG" }); }); });
      const all = Object.fromEntries(Object.entries(by).map(([d, m]) => [d, [...m.values()].sort((a, b) => (a.start < b.start ? -1 : 1))]));
      // on a game day shl.se can already call the day after "next", and today's games are in neither answer: they come from our own daily schedule, and each one that has started is read by itself
      const to = plan[now] || all[now] ? now : Object.keys(plan).sort().find((d) => d > now), was = new Set((all[to] || []).map((g) => g.id)), more = (plan[to] || []).filter((g) => !was.has(g[0])).map(([id, away, home, start, as, hs, last_]) => ({ id, state: as != null ? "OFF" : Date.parse(start) > Date.now() ? "FUT" : "LIVE", start, away, home, as: as || 0, hs: hs || 0, shots: 0, period: as != null ? 3 : 1, last: last_ || "REG" }));
      if (more.length) all[to] = [...(all[to] || []), ...more].sort((a, b) => (a.start < b.start ? -1 : 1));
      // today's games, finished or not. On a day without any, the next ones; after the season, the last ones played
      const D = Object.keys(all).sort(), show = all[now] ? now : D.find((d) => d > now) || D[D.length - 1] || now; return { day: show, games: all[show] || [], days: all };
    },
    async game(read, g) { const { over, plays } = await read(`/shl/game/${uuid(g.id)}`); return SHL.turn(over, plays, g); },
    turn(over, plays, g) {
      // the shootout's period is the word "shootout", not a number: it says how the game ended and counts for nobody's numbers
      const so = (plays || []).some((e) => e.period === "shootout"), list = (plays || []).filter((e) => e.type !== "period" && Number.isInteger(e.period) && secs(e.time) != null).map((e) => ({ ...e, s: (e.period - 1) * 1200 + secs(e.time), home: +((e.eventTeam || {}).place === "home") })).sort((a, b) => a.s - b.s || a.eventId - b.eventId);
      const goalies = {}, shots = [], goals = [], net = [null, null], team = (i) => (i ? g.home : g.away), keeps = list.filter((e) => e.type === "goalkeeper" && e.player);
      keeps.forEach((e) => { goalies[e.player.playerId] = { id: +e.player.playerId, name: name(e.player), no: e.player.jerseyToday || "", team: team(e.home) }; });
      [0, 1].forEach((i) => { const f = keeps.find((e) => e.home === i); if (f && f.isEntering) net[i] = +f.player.playerId; });   // a shot can share its second with the goalie's own start
      /* The model's facts about a shot, in feet from the middle of the goal line, as `meta` in data/impact/shl-xg-trees.json spells them out. `pre` is the shot or goal before in the same period, by either team, on goal or not.
         A penalty shot, a goal from a spot already used (a stand-in) and a shot at center ice (also a stand-in) get none */
      const box = [[], []], score = [0, 0], out = [false, false], used = new Set(), blank = (e) => e.locationX == null || e.locationY == null || (e.locationX === 260 && e.locationY === 0); let pre = null;
      // skaters, [away, home]: 5 less the penalties running and never under 3, or in overtime 3 and one more for each extra penalty on the other team. One more for a pulled goalie
      const runs = (h, t) => box[h].filter((p) => p.a <= t && t < p.b), on = (t, p) => { const n = [0, 1].map((h) => runs(h, t).length); return [0, 1].map((h) => (p > 3 ? Math.min(5, 3 + Math.max(0, n[1 - h] - n[h])) : Math.max(3, 5 - n[h])) + out[h]); };
      // the same length to both teams in the same second cancels out. A double minor is two minors, one after the other
      const sit = (h, a, min, minor) => { const k = box[1 - h].findIndex((p) => p.a === a && p.min === min && !p.half); if (k >= 0) { const [p] = box[1 - h].splice(k, 1); if (p.next) box[1 - h].splice(box[1 - h].indexOf(p.next), 1); return; }
        if (min === 4) { const next = { a: a + 120, b: a + 240, min, minor, half: true }; box[h].push({ a, b: a + 120, min, minor, next }, next); } else box[h].push({ a, b: a + min * 60, min, minor }); };
      const facts = (e, sk) => {
        const X = e.locationX, Y = e.locationY, x = X / FT, y = Y / FT, h = e.home, near = pre && pre.period === e.period, gap = near ? e.s - pre.s : NaN, same = +!!(near && pre.home === h), own = same && !blank(pre), px = own ? pre.locationX / FT : NaN, py = own ? pre.locationY / FT : NaN, soon = gap <= 10;
        return Float32Array.from([x, y, Math.max(Math.hypot(X, Y) / FT, .5), (X > 0 ? Math.atan2(Math.abs(Y), X) : Math.PI / 2 + Math.atan2(-X, Math.max(Math.abs(Y), .1))) * 180 / Math.PI, +(X < 0), sk[h], sk[1 - h], Math.max(-3, Math.min(3, score[h] - score[1 - h])), Math.min(e.period, 4), secs(e.time),
          +(same && gap <= 3), gap, Math.hypot(px - x, py - y), same, +(soon && pre.type === "shot"), +(soon && pre.type === "goal"), 0, +!soon, px, py]);
      };
      // one shot or goal: its facts, then what it changes for the next
      const look = (e) => {
        const sk = on(e.s, e.period), h = e.home, goal = e.type === "goal", at = e.locationX + "," + e.locationY; let f = null;
        if (!blank(e) && !e.isPenaltyShot && !e.isEmptyNetGoal && !out[1 - h] && !(goal && used.has(at))) { f = facts(e, sk); if (goal) used.add(at); }
        if (goal) { score[h]++; const p = runs(1 - h, e.s).filter((q) => q.minor).sort((c, d) => c.b - d.b)[0]; if (p && sk[h] > sk[1 - h]) { p.b = e.s; if (p.next) { p.next.a = e.s; p.next.b = e.s + 120; } } }   // a power-play goal ends the minor with the least left
        pre = e; return f;
      };
      list.forEach((e) => {
        if (e.type === "penalty") { const v = e.variant || {}, n = (k) => +v[k] || 0; [["minorTime", 1], ["benchTime", 1], ["doubleMinorTime", 1], ["majorTime", 0], ["mPTime", 0]].forEach(([k, minor]) => { if (n(k)) sit(e.home, e.s, n(k), minor); }); return; }
        if (e.type === "goalkeeper") { const t = secs(e.time); if (e.isEntering) out[e.home] = false; else if (e.isEntering === false && e.player && net[e.home] === +e.player.playerId && t && t < 1200 && !(e.period > 2 && t >= 1195)) out[e.home] = true; }   // the goalies also "leave" as a period ends
        if (e.type === "goalkeeper" && e.player) { const id = +e.player.playerId; if (e.isEntering) net[e.home] = id; else if (net[e.home] === id) net[e.home] = null; return; }
        if (e.type !== "goal" && e.type !== "shot") return; const scored = e.type === "goal", by = name(e.player || {}), f = look(e);
        if (scored) goals.push({ s: e.s, home: e.home, by, open: !!e.isEmptyNetGoal }); else if (!(e.goalSection > 0)) return;
        // on a goal the players on the ice are listed, and the goalie is the one of them we know
        const own = net[1 - e.home], saw = scored && (e.nep || []).find((p) => goalies[p.playerId]), id = e.isEmptyNetGoal ? null : saw ? +saw.playerId : own; if (!id) return;
        const s = { g: id, p: e.period, s: e.s, goal: +scored, home: 1 - e.home, x: null, by, t: "", xg: null, f }, X = e.locationX, Y = e.locationY;
        if (!blank(e)) Object.assign(s, { x: GOAL - X / FT, y: Y / FT, ft: Math.hypot(X, Y) / FT });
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
