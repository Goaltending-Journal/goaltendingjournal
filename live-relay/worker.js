/* The Live Goalie Tracker's relay, a Cloudflare Worker. The NHL's live feed can't be read from another website's page, so the page
   asks this instead. It hands over two NHL answers unchanged and keeps each for a few seconds, so many viewers cost the NHL one read.
   If the NHL feed is down, /backup gives saves and goals against from PuckAPI's free game call (secret PUCKAPI_KEY, set in Cloudflare).
     /score            tonight's games
     /game/<id>        one game's plays
     /backup/<ids>     up to 7 games, comma separated: score, clock state and each goalie's saves only */
const NHL = "https://api-web.nhle.com/v1", SITES = ["https://goaltending-journal.github.io", "https://www.goalieresearch.com", "https://goalieresearch.com"];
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
      if ((m = /^\/backup\/(20\d{8}(?:,20\d{8}){0,6})$/.exec(path))) return say(200, await keep(path, 25, () => backup(m[1].split(","), env.PUCKAPI_KEY)));
      return say(404, '{"error":"Not here"}');
    } catch (e) { return say(502, '{"error":"The live feed did not answer"}'); }
  },
};
