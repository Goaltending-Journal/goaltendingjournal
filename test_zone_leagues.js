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
// season GSAx: four shots with the answers the training gave, then the facts the reader works out for the made-up game
const { totals, model } = require("./build_shl_gsax.js"), odds = (f) => LIVE_READ.trees(Float32Array.from(f), model), _ = NaN;
[[[24.278215, -17.716536, 30.055073, 36.119339, 0, 3, 3, 0, 4, 115, 0, _, _, 0, 0, 0, 0, 1, _, _], .129701], [[43.63517, -15.091864, 46.171337, 19.078695, 0, 5, 4, 0, 1, 400, 0, 9, 41.490627, 1, 1, 0, 0, 0, 27.887138, 23.293962], .098493], [[18.044619, 5.905512, 18.986399, 18.121861, 0, 5, 5, 0, 1, 50, 1, 2, 39.40424, 1, 1, 0, 0, 0, 40.354331, 38.385826], .216857], [[34.120735, -16.4042, 37.859245, 25.676815, 0, 4, 3, 0, 4, 259, 0, 55, 27.49845, 1, 0, 0, 0, 1, 8.2021, -7.217848], .125227]].forEach(([f, p]) => assert(Math.abs(odds(f) - p) < 2e-6, `${odds(f)} is not ${p}`));
const facts = (l) => shl.turn(null, [...plays.slice(0, 2), ...l], G).r.shots.map((s) => s.f && Object.fromEntries(model.names.map((n, i) => [n, s.f[i]]))), pen = (p, t, side, v) => ev("penalty", p, t, side, { variant: v }), goal = (p, t, side, x) => ev("goal", p, t, side, { player: P(50), goalSection: 1, locationX: x, locationY: 5 }), men = (l) => facts(l).map((f) => `${f.sh}v${f.df}`).join(" ");
const pp = facts([pen(1, "06:00", "away", { minorTime: "2" }), shot(1, "06:30", "home", 2, 50, 10), shot(1, "06:32", "home", 2, 20, -10), goal(1, "06:40", "home", 30), shot(1, "06:50", "home", 2), ev("shot", 1, "07:00", "home", { player: P(50), goalSection: 3, locationX: 40, locationY: 0, isPenaltyShot: true }), shot(1, "07:30", "home", 2, 260, 0), shot(1, "07:32", "home", 2), shot(2, "00:05", "home", 2)]);
assert.deepEqual(pp.slice(0, 4).map((f) => [f.sh, f.df, f.sd, f.reb, f.k_shot, f.k_goal]), [[5, 4, 0, 0, 0, 0], [5, 4, 0, 1, 1, 0], [5, 4, 0, 0, 1, 0], [5, 5, 1, 0, 0, 1]], "a power play, a rebound, and the goal that ends it");
assert(Math.abs(pp[1].move - Math.hypot(30, 20) / 3.048) < 1e-4); assert.equal(pp[4], null, "a penalty shot gets no chance"); assert.equal(pp[5], null, "nor does a shot with the stand-in spot at center ice");
assert(pp[6].gap === 2 && pp[6].reb === 1 && Number.isNaN(pp[6].move) && Number.isNaN(pp[6].px), "that shot still counts as the one before, without a spot"); assert(pp[7].same === 0 && Number.isNaN(pp[7].gap) && Number.isNaN(pp[7].px), "a new period starts afresh");
assert.equal(men([pen(1, "06:00", "away", { doubleMinorTime: "4" }), goal(1, "06:30", "home", 31), shot(1, "08:29", "home", 2), shot(1, "08:30", "home", 2)]), "5v4 5v4 5v5", "a goal ends half a double minor, and the other half starts there");
assert.equal(men([pen(1, "06:00", "away", { majorTime: "5" }), goal(1, "06:30", "home", 31), shot(1, "10:59", "home", 2), shot(1, "11:00", "home", 2)]), "5v4 5v4 5v5", "a goal doesn't end a major");
assert.equal(men([pen(1, "06:00", "away", { minorTime: "2" }), pen(1, "06:00", "home", { minorTime: "2" }), shot(1, "06:30", "home", 2)]), "5v5", "the same penalty to both teams cancels out");
assert.equal(men([shot(4, "01:00", "home", 2), pen(4, "01:10", "away", { minorTime: "2" }), shot(4, "01:30", "home", 2), shot(4, "01:40", "away", 2)]), "3v3 4v3 3v4", "overtime is 3 on 3, and a penalty gives the other team a fourth skater");
const sums = totals(plays, G, 0); assert.deepEqual(Object.values(sums).map((t) => [t[2], t[3]]), [[2, 1], [1, 0], [1, 0]]);
const year = JSON.parse(fs.readFileSync(__dirname + "/" + shl.gsax)); assert(year.goalies.every((t) => t.length === 7) && Math.abs(year.goalies.reduce((a, t) => a + t[6], 0)) < 60, "a season's GSAx adds up to about zero");
console.log("The season GSAx reads right");
// the calendar: which day is on screen, by the clock in Sweden
const days = async () => {
  const RealDate = Date, at = (iso) => { ctx.Date = vm.runInNewContext(`(D, t) => class extends D { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } }`)(RealDate, RealDate.parse(iso)); };
  const one = (id, start, state) => ({ uuid: id, startDateTime: start, state, homeTeamInfo: { code: "HV71", score: 1 }, awayTeamInfo: { code: "BIF", score: 2 } }), feed = (last, next) => async () => ({ last: last && { date: last[1].slice(0, 10), games: [one(...last)] }, next: next && { date: next[1].slice(0, 10), games: [one(...next)] } });
  const A = ["aaaaaaaaaa", "2026-12-30T18:00:00Z", "post-game"], B = ["aaaaaaaaab", "2027-01-02T17:00:00Z", "pre-game"];
  at("2026-12-31T05:00:00Z"); assert.equal(shl.today(), "2026-12-30", "6:00 AM in Sweden is still last night"); assert.equal((await shl.night(feed(A, B))).day, "2026-12-30");
  at("2026-12-31T07:00:00Z"); assert.equal(shl.today(), "2026-12-31", "8:00 AM is a new day"); const n = await shl.night(feed(A, B)); assert.equal(n.day, "2027-01-02", "a day without games opens on the next ones"); assert.equal(n.games[0].state, "FUT"); assert.equal(n.days["2026-12-30"][0].as, 2);
  at("2027-04-01T12:00:00Z"); assert.equal((await shl.night(feed(A, null))).day, "2026-12-30", "after the last game, its day stays");
  at("2026-07-01T05:59:00Z"); assert.equal(shl.today(), "2026-06-30"); at("2026-07-01T06:00:00Z"); assert.equal(shl.today(), "2026-07-01", "summer time moves the turn by an hour"); delete ctx.Date;
  const cal = JSON.parse(fs.readFileSync(__dirname + "/" + shl.schedule)).days; Object.entries(cal).forEach(([d, l]) => l.forEach((g) => { assert.equal(new Date(g[3]).toLocaleDateString("en-CA", { timeZone: shl.zone }), d); assert(shl.clubs[g[1]] && shl.clubs[g[2]], `${g[1]} or ${g[2]} is not a club we know`); }));
  console.log("The calendar reads right");
};
days().catch((e) => { console.error(e); process.exit(1); });
const [a, b] = process.argv.slice(2);
if (a && b) {
  const pl = JSON.parse(fs.readFileSync(a)), box = JSON.parse(fs.readFileSync(b)), x = shl.turn(null, pl, { ...G, state: "OFF" }).r; let n = 0;
  for (const s of ["home", "away"]) for (const y of box.gkStats[s + "TeamValue"].filter((z) => z.SOGA)) { const m = x.shots.filter((q) => q.g === y.info.playerId), ga = m.filter((q) => q.goal).length; console.log(x.goalies[y.info.playerId].name, `${m.length} shots, ${m.length - ga} saves, ${ga} goals; official ${y.SOGA}, ${y.SVS}, ${y.GA}`); assert.deepEqual([m.length, m.length - ga, ga], [y.SOGA, y.SVS, y.GA]); n++; }
  console.log(n, "goalies match the box score");
}
