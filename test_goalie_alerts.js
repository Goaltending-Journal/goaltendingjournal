/* node test_goalie_alerts.js            made-up games
   node test_goalie_alerts.js <folder>   also counts the alerts over a folder of the NHL's play-by-play files, one JSON a game */
require("./goalie-alerts.js"); const A = GOALIE_ALERTS, fs = require("fs"), ok = (x, m) => { if (!x) { console.log("FAIL", m); process.exitCode = 1; } };
const F = { gp0: [21], gs0: [21, 22], ebugs: { HOM: ["Zoë Spare"] } }, g0 = { id: 1, away: "AWY", home: "HOM", as: 0, hs: 0, period: 1, clock: "20:00", live: true };
const spots = [[10, 2, "A", "One"], [21, 1, "B", "New"], [22, 1, "Zoe", "Spare"]].map(([playerId, teamId, a, b]) => ({ playerId, teamId, positionCode: "G", firstName: { default: a }, lastName: { default: b } }));
const play = (n, t, kind, d, code = "1551") => ({ typeDescKey: kind, timeInPeriod: t, situationCode: code, periodDescriptor: { number: n, periodType: n === 5 ? "SO" : "REG" }, details: d });
const game = (...plays) => A.plays({ id: 1, homeTeam: { id: 1, abbrev: "HOM" }, awayTeam: { id: 2, abbrev: "AWY" }, rosterSpots: spots, plays }, F);
const kinds = (g, r, soon) => A.now({ ...g0, ...g }, r, soon, F).filter((a) => a.on).map((a) => a.kind).join();
const onHome = play(1, "01:00", "shot-on-goal", { eventOwnerTeamId: 2, goalieInNetId: 21 }), onAway = play(1, "02:00", "shot-on-goal", { eventOwnerTeamId: 1, goalieInNetId: 10 });
[[["1451", 0, 1], ["1541", 1, 1], ["1351", 0, 2], ["1551"], ["0651"], ["0541"], ["1441"], ["1331"], ["1010"], ["0551", 0], ["1460", 0, 1]]].flat().forEach(([c, home, by]) => { const s = A.short(c); ok(by ? s && s.home === home && s.by === by : !s, `skaters ${c} ${JSON.stringify(s)}`); });
ok(kinds({ live: false }, null, [10, 21]) === "debutwatch" && kinds({ live: false }, null, [10, 22]) === "firstwatch", "before the game");
ok(kinds({}, game(onHome, onAway)) === "ebug,debut", "a debut, and an emergency goalie dressed: " + kinds({}, game(onHome, onAway)));
const quiet = game(onHome, onAway);
ok(/duel/.test(kinds({ period: 2, clock: "17:00", break: true }, quiet)) && !/duel/.test(kinds({ period: 2, clock: "00:30" }, quiet)), "duel from the second break on");
ok((kinds({ period: 3, clock: "10:00" }, quiet).match(/donut/g) || []).length === 2 && !/donut/.test(kinds({ period: 3, clock: "10:01" }, quiet)), "donut watch in the last ten minutes");
ok(/tied/.test(kinds({ period: 3, clock: "02:00", as: 1, hs: 1 }, quiet)) && !/tied/.test(kinds({ period: 3, clock: "02:01" }, quiet)) && !/tied/.test(kinds({ period: 3, clock: "01:00", hs: 1 }, quiet)), "tied late");
const swap = game(onHome, onAway, play(1, "05:00", "goal", { eventOwnerTeamId: 2, goalieInNetId: 21, scoringPlayerId: 9, assist1PlayerId: 10 }), play(1, "06:00", "shot-on-goal", { eventOwnerTeamId: 2, goalieInNetId: 22 }, "1541"));
ok(kinds({ clock: "13:30" }, swap) === "ebugin,debut,assist,change,sh", "the emergency goalie goes in: " + kinds({ clock: "13:30" }, swap));
ok(kinds({ clock: "08:00" }, swap) === "ebugin,debut,sh", "news fades");
const own = game(onHome, onAway, play(3, "19:00", "goal", { eventOwnerTeamId: 1, scoringPlayerId: 21 }, "0651"));
ok(/^goal,/.test(kinds({ period: 3, clock: "00:50", hs: 1 }, own)), "a goalie goal"); ok(A.now({ ...g0, live: false, over: true, period: 3, hs: 1 }, own, null, F).filter((a) => a.kind === "shutout").length === 1, "one shutout");
const pk = A.now({ ...g0, clock: "13:00", sit: { situationCode: "1541", secondsRemaining: 90 } }, quiet, null, F).find((a) => a.kind === "sh"), later = A.now({ ...g0, clock: "12:30", sit: { situationCode: "1541", secondsRemaining: 60 } }, quiet, null, F).find((a) => a.kind === "sh");
ok(pk && pk.team === "HOM" && pk.left === 90 && pk.id === later.id && !/sh/.test(kinds({ sit: undefined }, swap)), "one penalty is one alert, gone when the feed drops it");
if (process.argv[2]) {
  const n = {}, seen = [], live = {}; fs.readdirSync(process.argv[2]).forEach((f, i) => { const p = JSON.parse(fs.readFileSync(`${process.argv[2]}/${f}`)), firsts = global.FIRSTS || F, g = { id: p.id, away: p.awayTeam.abbrev, home: p.homeTeam.abbrev };
    const end = A.now({ ...g, over: true, period: 3, clock: "00:00" }, A.plays(p, firsts), null, firsts); end.forEach((a) => { n[a.kind] = (n[a.kind] || 0) + 1; if (/debut|first|ebug|^goal/.test(a.kind)) seen.push(`${p.id} ${a.title} ${a.name}`); });
    if (i % 6) return; let as = 0, hs = 0; const all = new Set();   // one game in six, played through from the first shot
    p.plays.forEach((x, k) => { const pd = x.periodDescriptor || {}; if (x.typeDescKey === "goal" && pd.periodType !== "SO") ({ awayScore: as, homeScore: hs } = x.details); if (k % 8 || pd.periodType === "SO") return;
      A.now({ ...g, as, hs, period: pd.number, clock: x.timeRemaining, live: true }, A.plays({ ...p, plays: p.plays.slice(0, k + 1) }, firsts), null, firsts).forEach((a) => a.on && all.add(a.kind)); });
    all.forEach((k) => (live[k] = (live[k] || 0) + 1)); live.games = (live.games || 0) + 1; });
  console.log("season", n); console.log(seen.join("\n")); console.log("live, games with each", live);
}
console.log(process.exitCode ? "failed" : "goalie-alerts.js passes");
