/* The NHL Goalie Zone's relay, a Cloudflare Worker. The NHL's live feed can't be read from another website's page, so the page
   asks this instead. It hands over two NHL answers unchanged and keeps each for a few seconds, so many viewers cost the NHL one read.
   If the NHL feed is down, /backup gives saves and goals against from PuckAPI's free game call (secret PUCKAPI_KEY, set in Cloudflare).
     /score            tonight's games
     /game/<id>        one game's plays
     /shl/night        the SHL's last and next game days, from shl.se
     /shl/game/<id>    one SHL game: its clock and score, and its plays
     /shl/feed/<path>  the few other shl.se answers the page may need, unchanged
     /mug/<season>/<club>/<id>.png  one goalie's NHL headshot, passed on so a Share picture can be saved with it in
     /backup/<ids>     up to 7 games, comma separated: score, clock state and each goalie's saves only */
const NHL = "https://api-web.nhle.com/v1", SITES = ["https://goaltending-journal.github.io", "https://www.goalieresearch.com", "https://goalieresearch.com",
  "https://goaliezone.tv", "https://www.goaliezone.tv", "https://goaliezone.pages.dev"];
const kept = new Map();   // this machine's own short memory, beside Cloudflare's cache

async function keep(key, seconds, load) {
  const now = Date.now(), old = kept.get(key);
  if (old && now - old.at < seconds * 1000) return old.body;
  const body = load().catch((e) => { kept.delete(key); throw e; });
  if (kept.size > 60) kept.clear();
  kept.set(key, { at: now, body });
  return body;
}
async function nhl(path, seconds) {
  const r = await fetch(NHL + path, { headers: { "User-Agent": "live-goalie-tracker" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": seconds, "300-599": 0 } }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`NHL ${r.status}`);
  return r.text();
}
async function shl(path, seconds) {
  const r = await fetch("https://www.shl.se/api" + path, { headers: { "User-Agent": "live-goalie-tracker", "x-s8y-instance-id": "shl1_shl" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": seconds, "300-599": 0 } }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`SHL ${r.status}`);
  const t = (await r.text()).trim(); if (!t) return "null";   // a game that hasn't started answers with nothing
  JSON.parse(t); return t;
}
// shl.se wants the season on show for its game days. Its directory names it, but it is a big file, so it is read once an hour
const season = () => keep("shl-season", 3600, async () => { const l = JSON.parse(await shl("/statistics-v2/layout-info", 3600)), d = ((Array.isArray(l) ? l[0] : l) || {}).ssgtDefaultValue, id = (x) => (x || {}).uuid; if (!d || !d.ssgtUuid) throw new Error("no SHL season"); return { ssgt: d.ssgtUuid, season: id(d.season), series: id(d.series), type: id(d.gameType) }; });
// one of the two may be missing at either end of a season
const night = async () => { const s = await season(), [last, next] = await Promise.allSettled(["last", "next"].map((w) => shl(`/sports-v2/${w}-game-day?seasonSeriesGameType=${s.ssgt}`, 20))), v = (x) => (x.status === "fulfilled" ? x.value : "null"); if (last.status !== "fulfilled" && next.status !== "fulfilled") throw last.reason; return `{"season":${JSON.stringify(s)},"last":${v(last)},"next":${v(next)}}`; };
const pair = async (a, x, b, y) => { const [m, n] = await Promise.all([x, y]); return `{"${a}":${m},"${b}":${n}}`; };
async function backup(ids, key) {
  if (!key) throw new Error("no backup key");
  const r = await fetch("https://mcp.puckapi.com/v1/get_game_detail", { method: "POST", headers: { "x-api-key": key, "Content-Type": "application/json", "User-Agent": "live-goalie-tracker" }, body: JSON.stringify({ game_ids: ids }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`PuckAPI ${r.status}`);
  const j = await r.json(), d = j.data || j, rows = d.games || d.results || (d.game ? [d] : []);
  return JSON.stringify({ games: rows.filter((g) => g && g.game).map((g) => ({ id: +g.game.id, state: g.game.gameState, period: ((g.box_score || {}).periods || []).length,
    away: [g.game.awayTeam, g.game.awayScore], home: [g.game.homeTeam, g.game.homeScore],
    goalies: ((g.box_score || {}).goalies || []).map((x) => ({ id: x.player_id, name: x.name, team: x.team, saves: x.saves, ga: x.goals_against })) })) });
}
export default {
  async fetch(req, env) {
    const from = req.headers.get("Origin") || "", site = SITES.includes(from), path = new URL(req.url).pathname;
    const head = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=5", Vary: "Origin", ...(site ? { "Access-Control-Allow-Origin": from } : {}) };
    const say = (status, body) => new Response(body, { status, headers: status === 200 ? head : { ...head, "Cache-Control": "no-store" } });
    if (req.method !== "GET") return say(405, '{"error":"GET only"}');
    if (!site) return say(403, '{"error":"This relay only serves The Goaltending Research Project"}');
    try {
      let m;
      if (path === "/score") return say(200, await keep(path, 8, () => nhl("/score/now", 8)));
      if ((m = /^\/game\/(20\d{8})$/.exec(path))) return say(200, await keep(path, 8, () => nhl(`/gamecenter/${m[1]}/play-by-play`, 8)));
      if ((m = /^\/mug\/(20\d{6}\/[A-Z]{3}\/8\d{6})\.png$/.exec(path))) {
        const r = await fetch(`https://assets.nhle.com/mugs/nhl/${m[1]}.png`, { headers: { "User-Agent": "live-goalie-tracker" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 86400, "300-599": 0 } }, signal: AbortSignal.timeout(8000) });
        return r.ok && /^image\//.test(r.headers.get("Content-Type") || "") ? new Response(r.body, { headers: { ...head, "Content-Type": r.headers.get("Content-Type"), "Cache-Control": "public, max-age=86400" } }) : say(404, '{"error":"No picture"}');
      }
      if (path === "/shl/night") return say(200, await keep(path, 20, () => night()));
      if ((m = /^\/shl\/feed(\/(?:sports-v2\/(?:last-game-day|next-game-day|game-schedule|game-info\/[a-z0-9]{10})|gameday\/(?:boxscore|game-info|team-stats)\/[a-z0-9]{10}))$/.exec(path))) { const ask = new URL(req.url).search; return ask.length > 300 ? say(404, '{"error":"Not here"}') : say(200, await keep(path + ask, 20, () => shl(m[1] + ask, 20))); }
      if ((m = /^\/shl\/game\/([a-z0-9]{10})$/.exec(path))) return say(200, await keep(path, 8, () => pair("over", shl(`/gameday/game-overview/${m[1]}`, 8), "plays", shl(`/gameday/play-by-play/${m[1]}`, 8))));
      if ((m = /^\/backup\/(20\d{8}(?:,20\d{8}){0,6})$/.exec(path))) return say(200, await keep(path, 25, () => backup(m[1].split(","), env.PUCKAPI_KEY)));
      return say(404, '{"error":"Not here"}');
    } catch (e) { return say(502, '{"error":"The live feed did not answer"}'); }
  },
};
