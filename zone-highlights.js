/* Video for each NHL game (Goldy, 2027-01-01: "Official links plus fan finds"). Links only: GoalieZone never copies, hosts or plays a video.
     ZONE_HIGHLIGHTS.goals(shots)  the goals with an NHL.com clip, from the shots LIVE_READ already made (s.clip)
     ZONE_HIGHLIGHTS.film(g)       { recap, condensed } for a game from the relay's /score, or null for each one the NHL hasn't posted
     ZONE_HIGHLIGHTS.saves(id)     promise of [{ id, url, site, goalie }]: saves members found and Goldy approved. Ask only when someone opens the tab
     ZONE_HIGHLIGHTS.send({ url, game, goalie, own })   promise of a line to show; a refusal throws an Error whose message can be shown as it is. ZONE_ACCOUNT.member() says whether someone is signed in */
(() => {
  const TEST = location.hostname === "localhost", API = TEST ? "http://localhost:8801" : "https://accounts.goaliezone.tv", RELAY = "https://live-goalie-zone.goalieresearch.workers.dev";
  const nhl = (p) => (/^\/video\/[\w-]+$/.test(p || "") ? "https://www.nhl.com" + p : null), kept = new Map();
  window.ZONE_HIGHLIGHTS = {
    goals: (shots) => shots.filter((s) => s.goal && s.clip),
    film: (g) => ({ recap: nhl(g.threeMinRecap), condensed: nhl(g.condensedGame) }),
    saves(id) {
      const k = kept.get(id); if (k && Date.now() - k.at < 6e4) return k.list;
      const list = fetch(`${API}/saves?game=${id}`, { credentials: "omit" }).then((r) => r.json()).then((b) => b.saves || []).catch(() => { kept.delete(id); return []; }); kept.set(id, { at: Date.now(), list }); return list;
    },
    async send(x) {
      const A = window.ZONE_ACCOUNT; if (!A) throw new Error("Sending saves works on goaliezone.tv.");
      try { return (await A.ask("POST", "/saves", x)).have ? "We already have that one. Thank you!" : "Sent. It shows here once it's approved."; } catch (e) { throw new Error(A.say(e)); }
    },
    async roster(id) {   // goalie names by NHL ID, and the matchup
      const p = await fetch(`${RELAY}/game/${id}`).then((r) => r.json()), n = { game: `${p.awayTeam.abbrev} at ${p.homeTeam.abbrev}, ${p.gameDate}` };
      for (const r of p.rosterSpots || []) if (r.positionCode === "G") n[r.playerId] = `${r.firstName.default} ${r.lastName.default}`; return n;
    },
  };
})();
