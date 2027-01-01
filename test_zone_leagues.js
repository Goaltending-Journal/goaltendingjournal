/* Checks zone-leagues.js, the GoalieZone's SHL reader. Run: node test_zone_leagues.js
   The small game below is made up. A saved game from shl.se can be checked against its own box score, without keeping the league's data in this repo:
   node test_zone_leagues.js plays.json boxscore.json */
const fs = require("fs"), assert = require("assert"), vm = require("vm");
const ctx = { window: {}, document: { getElementById: () => null }, location: { search: "" }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, URLSearchParams, console };
vm.runInNewContext(fs.readFileSync(__dirname + "/zone-leagues.js", "utf8"), ctx); const { shl } = ctx.window.ZONE_LEAGUES, G = { id: 1, home: "HV71", away: "BIF", state: "LIVE", last: "REG", start: "2027-01-01T18:00:00Z" };
assert.equal(ctx.window.ZONE_LEAGUE, null, "the switch must stay hidden while LIVE is false");
const P = (id, n = "A B") => ({ playerId: String(id), firstName: n.split(" ")[0], familyName: n.split(" ")[1], jerseyToday: "1" }), T = (place) => ({ place }); let k = 0;
const ev = (type, period, time, place, o) => ({ eventId: ++k, type, period, time, eventTeam: T(place), ...o }), shot = (p, t, side, sec, x = 60, y = 70) => ev("shot", p, t, side, { player: P(50, "Skater One"), goalSection: sec, locationX: x, locationY: y });
const plays = [ev("goalkeeper", 1, "00:00", "home", { player: P(1, "Home Goalie"), isEntering: true }), ev("goalkeeper", 1, "00:00", "away", { player: P(2, "Away Goalie"), isEntering: true }),
  shot(1, "02:00", "home", 3), shot(1, "03:00", "home", 0), shot(1, "04:00", "home", -3), shot(1, "05:00", "away", 9),
  ev("goal", 2, "01:00", "away", { player: P(51, "Scorer Two"), nep: [P(1)], goalSection: 1, locationX: 30, locationY: -10 }),
  ev("goalkeeper", 2, "01:00", "home", { player: P(1), isEntering: false }), ev("goalkeeper", 2, "01:00", "home", { player: P(3, "Backup Goalie"), isEntering: true }), shot(2, "02:00", "away", 4),
  ev("goal", 3, "19:00", "home", { player: P(50), isEmptyNetGoal: true, goalSection: 1, locationX: 300, locationY: 0 }), ];
const SO = [ev("shootout-penalty-shot", "shootout", "00:00", "home", { player: P(50), isPenaltyShot: true, goalSection: 2, isGoal: true }), ev("goal", "shootout", "00:00", "home", { player: P(50), goalSection: 2 }), { type: "period", period: "shootout", started: true, finished: false }];
const { r, g } = shl.turn({ state: "Ongoing", homeGoals: 1, awayGoals: 1, time: { period: 3, periodTime: "19:10" } }, [...plays].reverse(), G), of = (id) => r.shots.filter((s) => s.g === id);
assert.deepEqual([of(1).length, of(1).filter((s) => s.goal).length, of(2).length, of(3).length], [2, 1, 1, 1]); assert.equal(r.goals.filter((x) => x.open).length, 1);
assert.deepEqual([g.state, g.period, g.clock, g.break, g.hs, g.as], ["LIVE", 3, "0:50", false, 1, 1]);
const dot = of(2)[0]; assert(Math.abs(dot.x - 20 / .3048) < .01 && Math.abs(dot.y - 7 / .3048) < .01, "a shot from the dot lands on the drawn dot, 20 m out and 7 m across"); assert(Math.abs(dot.ft - Math.hypot(60, 70) / 3.048) < .01);
assert.equal(shl.turn({ state: "GameEnded", time: { period: 4, periodTime: "02:10" } }, plays, { ...G, state: "LIVE" }).g.last, "OT"); assert.equal(shl.turn(null, null, { ...G, start: new Date().toISOString() }).g.state, "FUT");
const end = shl.turn({ state: "GameEnded", time: { period: 4, periodTime: "00:00" } }, [...plays, ...SO], G); assert.equal(end.g.last, "SO"); assert.equal(end.r.shots.length, r.shots.length, "shootout shots are left out"); assert.equal(end.r.goals.length, r.goals.length);
assert.equal(shl.turn({ state: "Ongoing", time: { period: 4, periodTime: "05:00" } }, [...plays, ...SO], G).g.type, "SO");
console.log("The made-up game reads right");
// the expected goals: three shots with the answers the training gave, then the facts the reader works out for the made-up game
require("./live-read.js"); const model = JSON.parse(fs.readFileSync(__dirname + "/" + shl.model)), odds = (f) => LIVE_READ.trees(Float32Array.from(f), model), _ = NaN;
[[[19.685, 0, 19.685, 0, 0, 5, 5, 0, 2, 600, 0, 20, _, 0, 0, 0, 0, 1, _, _], .1841], [[59.055, -22.966, 63.364, 21.251, 0, 5, 5, 0, 2, 600, 0, 20, _, 0, 0, 0, 0, 1, _, _], .0131], [[8.202, -3.281, 8.834, 21.801, 0, 5, 4, 0, 2, 600, 1, 2, 42.175, 1, 1, 0, 0, 0, 49.213, 6.562], .425]].forEach(([f, p]) => assert(Math.abs(odds(f) - p) < 1e-4, `${odds(f)} is not ${p}`));
const pk = [ev("penalty", 1, "06:00", "away", { variant: { minorTime: "2" } }), shot(1, "06:30", "home", 2, 50, 10), shot(1, "06:32", "home", 2, 20, -10), ev("goal", 1, "06:40", "home", { player: P(50), goalSection: 1, locationX: 30, locationY: 5 }), shot(1, "06:50", "home", 2), ev("shot", 1, "07:00", "home", { player: P(50), goalSection: 3, locationX: 40, locationY: 0, isPenaltyShot: true })];
const facts = shl.turn(null, [...plays.slice(0, 2), ...pk], G).r.shots.map((s) => s.f && Object.fromEntries(model.names.map((n, i) => [n, s.f[i]])));
assert.deepEqual(facts.slice(0, 4).map((f) => [f.sh, f.df, f.sd, f.reb, f.k_shot, f.k_goal]), [[5, 4, 0, 0, 0, 0], [5, 4, 0, 1, 1, 0], [5, 4, 0, 0, 1, 0], [5, 5, 1, 0, 0, 1]], "a power play, a rebound, and the goal that ends it");
assert(Math.abs(facts[1].move - Math.hypot(30, 20) / 3.048) < 1e-4); assert.equal(facts[4], null, "a penalty shot gets no chance");
console.log("The expected goals read right");
const [a, b] = process.argv.slice(2);
if (a && b) {
  const pl = JSON.parse(fs.readFileSync(a)), box = JSON.parse(fs.readFileSync(b)), x = shl.turn(null, pl, { ...G, state: "OFF" }).r; let n = 0;
  for (const s of ["home", "away"]) for (const y of box.gkStats[s + "TeamValue"].filter((z) => z.SOGA)) { const m = x.shots.filter((q) => q.g === y.info.playerId), ga = m.filter((q) => q.goal).length; console.log(x.goalies[y.info.playerId].name, `${m.length} shots, ${m.length - ga} saves, ${ga} goals; official ${y.SOGA}, ${y.SVS}, ${y.GA}`); assert.deepEqual([m.length, m.length - ga, ga], [y.SOGA, y.SVS, y.GA]); n++; }
  console.log(n, "goalies match the box score");
}
