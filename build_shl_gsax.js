/* Season GSAx for the SHL's goalies and the season's schedule for the calendar, once a day (Goldy, 2027-01-01). Run: node build_shl_gsax.js
   Reads shl.se through the GoalieZone's own relay, one game at a time, with the page's own reader (zone-leagues.js) and the SHL's expected goals model.
   data/impact/shl-games.json keeps each finished game's totals, so only new games are read, plus the last three days' in case shl.se corrected them. No shots are kept.
   data/impact/shl-schedule.json is every game by its Swedish day, as schedule-data.js has the NHL's: [id, away, home, start time (UTC), away score, home score, how it ended]; a game not played yet stops after the start time.
   data/impact/shl-season.json is what the page shows: [id, name, team, games, shots, goals against, GSAx], best first */
const fs = require("fs"), vm = require("vm"), at = (f) => `${__dirname}/${f}`, load = (f) => JSON.parse(fs.readFileSync(at(f)));
const RELAY = "https://live-goalie-zone.goalieresearch.workers.dev", GAMES = "data/impact/shl-games.json", SEASON = "data/impact/shl-season.json", DAYS = "data/impact/shl-schedule.json";
const read = async (p) => { for (let n = 0; ; n++) try { const r = await fetch(RELAY + p, { headers: { Origin: "https://goaliezone.tv" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status} for ${p}`); return await r.json(); } catch (e) { if (n > 1) throw e; await new Promise((f) => setTimeout(f, 2000)); } };

require("./live-read.js");
const ctx = { window: {}, document: { getElementById: () => null }, location: { search: "" }, localStorage: { getItem: () => null }, URLSearchParams, console };
vm.runInNewContext(fs.readFileSync(at("zone-leagues.js"), "utf8"), ctx); const { shl } = ctx.window.ZONE_LEAGUES, model = load("data/impact/shl-xg-trees.json");

/* One game's goalies: { id: [name, team, shots, goals against, expected goals less goals] }. `add` is the season's scale, added before the odds are worked out.
   Shots and goals against are all of them; GSAx leaves out the few shots the model can't judge */
function totals(plays, g, add) {
  const { goalies, shots } = shl.turn(null, plays, { ...g, state: "OFF" }).r, out = {};
  shots.forEach((s) => { const o = goalies[s.g], t = out[s.g] = out[s.g] || [o.name, o.team, 0, 0, 0]; t[2]++; t[3] += s.goal; if (s.f) { const p = LIVE_READ.trees(s.f, model); t[4] += 1 / (1 + Math.exp(-(Math.log(p / (1 - p)) + add))) - s.goal; } });
  Object.values(out).forEach((t) => { t[4] = +t[4].toFixed(3); }); return out;
}

async function main() {
  const { season: s } = await read("/shl/night"), every = (await read(`/shl/feed/sports-v2/game-schedule?seasonUuid=${s.season}&seriesUuid=${s.series}&gameTypeUuid=${s.type}&gamePlace=all&played=all`)).gameInfo, list = every.filter((g) => /^post/.test(g.state)), code = (t) => (t.names || {}).code || t.code, dates = {};
  every.filter((g) => shl.num(g.uuid) && g.rawStartDateTime).sort((a, b) => (a.rawStartDateTime < b.rawStartDateTime ? -1 : 1)).forEach((g) => { const d = new Date(g.rawStartDateTime).toLocaleDateString("en-CA", { timeZone: shl.zone }), a = g.awayTeamInfo, h = g.homeTeamInfo;
    (dates[d] = dates[d] || []).push([shl.num(g.uuid), code(a), code(h), g.rawStartDateTime.replace(".000Z", "Z"), ...(/^post/.test(g.state) ? [+a.score || 0, +h.score || 0, g.shootout ? "SO" : g.overtime ? "OT" : "REG"] : [])]); });
  if (every.length) fs.writeFileSync(at(DAYS), `{"days":{\n${Object.entries(dates).map(([d, l]) => `${JSON.stringify(d)}:${JSON.stringify(l)}`).join(",\n")}\n}}\n`);
  if (!list.length) return console.log("No SHL games played yet; nothing changed.");
  const first = list.map((g) => g.rawStartDateTime).sort()[0], y = +first.slice(0, 4) - (+first.slice(5, 7) < 7), season = `${y}-${String(y + 1).slice(2)}`, add = ((model.meta.season_scale || {})[season] || {}).add_to_logit || 0, key = `${season} v${model.meta.version} ${add}`;
  let old = {}; try { const d = load(GAMES); if (d.key === key) old = d.games; } catch (e) { /* the first run */ }
  const games = {}, late = new Date(Date.now() - 3 * 864e5).toISOString();
  for (const g of list) {
    const d = g.rawStartDateTime; if (old[g.uuid] && d < late) { games[g.uuid] = old[g.uuid]; continue; }
    const { plays } = await read(`/shl/game/${g.uuid}`); if (!(plays || []).length) { if (old[g.uuid]) games[g.uuid] = old[g.uuid]; continue; }
    games[g.uuid] = { date: d.slice(0, 10), goalies: totals(plays, { home: code(g.homeTeamInfo), away: code(g.awayTeamInfo) }, add) };
  }
  const sum = {}, days = Object.values(games).sort((a, b) => (a.date < b.date ? -1 : 1));
  days.forEach((g) => Object.entries(g.goalies).forEach(([id, [name, team, sa, ga, x]]) => { const t = sum[id] = sum[id] || [+id, name, team, 0, 0, 0, 0]; t[1] = name; t[2] = team; t[3]++; t[4] += sa; t[5] += ga; t[6] += x; }));
  const goalies = Object.values(sum).map((t) => [...t.slice(0, 6), +t[6].toFixed(2)]).sort((a, b) => b[6] - a[6]);
  fs.writeFileSync(at(GAMES), `{"key":${JSON.stringify(key)},"games":{\n${Object.entries(games).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}}\n`);
  fs.writeFileSync(at(SEASON), JSON.stringify({ season, asOf: days[days.length - 1].date, games: days.length, goalies }) + "\n");
  console.log(`SHL GSAx for ${goalies.length} goalies from ${days.length} games to ${days[days.length - 1].date}; the league adds up to ${goalies.reduce((a, t) => a + t[6], 0).toFixed(1)}.`);
}
module.exports = { totals, shl, model }; if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
