/* NHL GoalieZone alerts: the moments a goalie fan would run back to the screen for (Goldy, 2026-12-30). Data only; the page decides how they look.
     GOALIE_ALERTS.plays(p, firsts)      p: a game's play-by-play from the NHL. Everything that has to be read from its plays; call it once per read and keep the answer.
     GOALIE_ALERTS.now(g, plays, soon)   g: { id, away, home, as, hs, period, clock "MM:SS" left, break, live, over, sit }; sit: the score feed's own `situation`
                                       (it is there only during a power play; leave the key out when the feed is down); soon: [away, home] projected starters' ids before the game.
   now() returns the alerts in order of importance: { id, kind, title, team, goalie, name, on, at, left }. `id` stays the same for as long as the alert is the same one, so a page
   can announce each id once. `on` is false once it is history (a Goalie Goal in the 1st period, say). `at` is seconds into the game, null when it hasn't started. `left` is the seconds left on a penalty.
   firsts: goalie-firsts-data.js, who has never played or started in the NHL. The feed never says that a goalie is hurt: "change" is a new goalie coming in,
   "ebug" an emergency goalie on the lineup or in the net. */
(function (root) {
  const TITLE = { goal: "Goalie Goal", ebugin: "EBUG in Net", ebug: "EBUG Alert", debut: "NHL Debut", debutwatch: "NHL Debut Watch", first: "Rookie Lap", firstwatch: "Rookie Lap Watch", assist: "Goalie Assist", change: "Goalie Change", donut: "Donut Watch", shutout: "Shutout", duel: "Official Goalie Duel", tied: "Tied, Final 2:00", three: "5 on 3", sh: "Shorthanded" };
  const ORDER = Object.keys(TITLE), secs = (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const plain = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  const make = (g, kind, x = {}) => ({ id: [g, kind, x.key ?? x.goalie ?? x.team ?? ""].join("-"), kind, title: TITLE[kind], team: x.team || "", goalie: x.goalie || 0, name: x.name || "", on: x.on !== false, at: x.at ?? null, left: x.left ?? null });
  // skaters on the goalies' two sides from the feed's four digits: away goalie, away skaters, home skaters, home goalie
  const short = (code) => { const m = /^([01])(\d)(\d)([01])$/.exec(code || ""); if (!m) return null; const [ag, a, h, hg] = m.slice(1).map(Number); if (a < 3 || h < 3) return null;   // a penalty shot or the shootout
    const as = a - (ag ? 0 : 1), hs = h - (hg ? 0 : 1); return as === hs ? null : as < hs ? (ag ? { home: 0, by: hs - as } : null) : hg ? { home: 1, by: as - hs } : null; };

  function plays(p, firsts = {}) {
    const hid = p.homeTeam.id, club = (home) => (home ? p.homeTeam : p.awayTeam).abbrev, G = {}, list = [], net = [null, null], ga = {}, goals = [0, 0], used = [[], []], gp0 = new Set(firsts.gp0), gs0 = new Set(firsts.gs0);
    (p.rosterSpots || []).forEach((r) => { if (r.positionCode === "G") G[r.playerId] = { id: r.playerId, home: +(r.teamId === hid), name: `${(r.firstName || {}).default || ""} ${(r.lastName || {}).default || ""}`.trim() }; });
    const spare = (x) => ((firsts.ebugs || {})[club(x.home)] || []).some((n) => plain(n) === plain(x.name));
    const add = (kind, x, at, more) => list.push(make(p.id, kind, { team: club(x.home), goalie: x.id, name: x.name, at, ...more }));
    let code = "", at = 0;
    for (const play of p.plays || []) {
      const per = play.periodDescriptor || {}, t = secs(play.timeInPeriod), d = play.details || {}; if (per.number == null || t == null) continue;
      if (per.periodType === "SO") { code = ""; continue; }
      at = (per.number - 1) * 1200 + t; if (/^\d{4}$/.test(play.situationCode || "")) code = play.situationCode;
      const x = G[d.goalieInNetId];
      if (x && net[x.home] !== x.id) {
        const start = !used[x.home].length, seen = used[x.home].includes(x.id); net[x.home] = x.id; if (!seen) used[x.home].push(x.id);
        if (!start) add("change", x, at, { key: `${x.id}-${at}` });
        if (!seen && spare(x)) add("ebugin", x, at);
        if (!seen) { if (gp0.has(x.id)) add("debut", x, at); else if (start && gs0.has(x.id)) add("first", x, at); }
      }
      if (play.typeDescKey === "goal") {
        goals[+(d.eventOwnerTeamId === hid)]++; if (x) ga[x.id] = (ga[x.id] || 0) + 1;
        const by = G[d.scoringPlayerId]; if (by) add("goal", by, at, { key: `${by.id}-${at}` });
        [d.assist1PlayerId, d.assist2PlayerId].forEach((i) => { if (G[i]) add("assist", G[i], at, { key: `${i}-${at}` }); });
      }
    }
    Object.values(G).forEach((x) => { if (spare(x) && !list.some((a) => a.kind === "ebugin" && a.goalie === x.id)) add("ebug", x, null); });
    return { list, code, at, used: used.map((u) => u.map((i) => G[i])), ga, goals };
  }

  function now(g, r, soon, firsts = {}) {
    const out = [], left = secs(g.clock), at = g.period ? (Math.min(g.period, 4) - 1) * 1200 + (left == null ? 0 : (g.period > 3 ? 300 : 1200) - left) : null, club = (home) => (home ? g.home : g.away);
    if (!g.live && !g.over) {
      (soon || []).forEach((id, home) => { if (!id) return; if ((firsts.gp0 || []).includes(id)) out.push(make(g.id, "debutwatch", { team: club(home), goalie: id })); else if ((firsts.gs0 || []).includes(id)) out.push(make(g.id, "firstwatch", { team: club(home), goalie: id })); });
      return out;
    }
    if (!r) return out;
    // debuts, first starts and emergencies matter all game; a goal, an assist or a change is news for five minutes
    r.list.forEach((a) => out.push({ ...a, on: g.live && (["debut", "first", "ebug", "ebugin"].includes(a.kind) || at - a.at <= 300) }));
    const late = g.period > 3 || (g.period === 3 && left != null && left <= 600);
    [0, 1].forEach((home) => { const u = r.used[home], x = u[0]; if (u.length !== 1 || r.ga[x.id] || r.goals[1 - home] || (g.live && (home ? g.as : g.hs))) return;   // the shootout's extra goal isn't one against
      if (g.over) out.push(make(g.id, "shutout", { team: club(home), goalie: x.id, name: x.name, on: false, at })); else if (late) out.push(make(g.id, "donut", { team: club(home), goalie: x.id, name: x.name, at })); });
    if (!g.live) return sort(out);
    if (!g.as && !g.hs && ((g.period === 2 && g.break) || g.period > 2)) out.push(make(g.id, "duel", { at }));
    if (g.period === 3 && g.as === g.hs && left > 0 && left <= 120) out.push(make(g.id, "tied", { at }));
    const s = !g.break && short("sit" in g ? (g.sit || {}).situationCode : r.code); if (s) { const x = r.used[s.home].at(-1) || {}, left = (g.sit || {}).secondsRemaining; out.push(make(g.id, s.by > 1 ? "three" : "sh", { team: club(s.home), goalie: x.id, name: x.name, key: `${club(s.home)}-${left == null ? "" : at + left}`, at, left })); }
    return sort(out);
  }
  const sort = (a) => a.sort((x, y) => y.on - x.on || ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind));
  root.GOALIE_ALERTS = { plays, now, short, TITLE };
})(globalThis);
