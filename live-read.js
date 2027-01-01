/* Reads one game of the NHL's live play-by-play into the shots each goalie has faced, with our own expected goals on every shot.
   The same reading and the same model as build_impact.py (read_game, features, xg); test_live_read.py checks that the two agree. */
(function (root) {
  const secs = (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const TYPES = ["wrist", "snap", "slap", "backhand", "tip-in", "deflected", "wrap-around"], KINDS = ["faceoff", "hit", "giveaway", "takeaway", "shot-on-goal", "missed-shot", "blocked-shot", "stoppage"];
  function game(p) {
    const home = p.homeTeam, away = p.awayTeam, hid = home.id, goalies = {}, shots = [], goals = [], who = {};
    (p.rosterSpots || []).forEach((r) => { who[r.playerId] = `${(r.firstName || {}).default || ""} ${(r.lastName || {}).default || ""}`.trim(); });
    (p.rosterSpots || []).forEach((r) => { if (r.positionCode === "G") goalies[r.playerId] = { id: r.playerId, name: `${(r.firstName || {}).default || ""} ${(r.lastName || {}).default || ""}`.trim(), no: r.sweaterNumber || "", team: r.teamId === hid ? home.abbrev : away.abbrev }; });
    let hs = 0, as = 0, prev = null, code = "";
    for (const play of p.plays || []) {
      const kind = play.typeDescKey, per = play.periodDescriptor || {}, n = per.number, t = secs(play.timeInPeriod), d = play.details || {}, before = prev; prev = play;
      if (/^\d{4}$/.test(play.situationCode || "")) code = play.situationCode;
      if (per.periodType === "SO" || n == null || t == null || (kind !== "shot-on-goal" && kind !== "goal")) continue;
      const goal = kind === "goal", nh = goal ? d.homeScore ?? hs : hs, na = goal ? d.awayScore ?? as : as, own = d.eventOwnerTeamId, g = d.goalieInNetId;
      if (goal && own != null) goals.push({ s: (n - 1) * 1200 + t, home: +(own === hid), by: who[d.scoringPlayerId] || "", open: g == null });
      if (g == null || own == null) { hs = nh; as = na; continue; }   // empty net
      const byHome = own === hid, s = { g, p: n, s: (n - 1) * 1200 + t, goal: +goal, home: +!byHome, x: null, by: who[d.shootingPlayerId || d.scoringPlayerId] || "" };
      if (goal && /^https:\/\/(www\.)?nhl\.com\//.test(d.highlightClipSharingUrl || "")) s.clip = d.highlightClipSharingUrl;
      if (d.xCoord != null && d.yCoord != null) {
        const side = play.homeTeamDefendingSide, net = side === "left" || side === "right" ? (byHome ? (side === "right" ? "left" : "right") : side) : d.xCoord > 0 ? "right" : "left", f = net === "left" ? -1 : 1;
        const x = d.xCoord * f, y = d.yCoord * f, sc = /^\d{4}$/.test(play.situationCode || "") ? play.situationCode : "1551", a = +sc[1], h = +sc[2];
        let reb = 0, rush = 0, cross = 0; const pre = [null, null, null, null, ""];   // the event before: seconds earlier, its x and y, same team, what it was
        if (before && (before.periodDescriptor || {}).number === n) {
          const t0 = secs(before.timeInPeriod), b = before.details || {}, gap = t - t0;
          pre[4] = before.typeDescKey || ""; if (t0 != null && gap >= 0) pre[0] = gap;
          if (b.xCoord != null && b.yCoord != null) { pre[1] = b.xCoord * f; pre[2] = b.yCoord * f; }
          if (b.eventOwnerTeamId != null) pre[3] = +(b.eventOwnerTeamId === own);
          if (t0 != null && gap >= 0 && gap <= 4) {
            if (["shot-on-goal", "missed-shot", "blocked-shot"].includes(before.typeDescKey) && gap <= 3 && b.eventOwnerTeamId === own) reb = 1;
            if (b.xCoord != null && b.yCoord != null) { const bx = b.xCoord * f, by = b.yCoord * f; if (bx < 25) rush = 1; else if (gap <= 3 && Math.abs(by) >= 3 && Math.abs(y) >= 3 && by > 0 !== y > 0) cross = 1; }
          }
        }
        Object.assign(s, { x, y, t: d.shotType || "", sh: byHome ? h : a, df: byHome ? a : h, sd: byHome ? hs - as : as - hs, reb, rush, cross, pre });
      }
      shots.push(s); hs = nh; as = na;
    }
    return { id: p.id, home: home.abbrev, away: away.abbrev, goalies, shots, goals, code };
  }
  /* m is data/impact/xg-trees.json. A branch is [fact, cut, below the cut, the rest, 1 if unknown goes below]; facts in the order of build_impact.py's NAMES */
  function xg(s, m) {
    const dx = 89 - s.x, [gap, px, py, same, kind] = s.pre, no = (v, f) => (v == null ? NaN : f(v)), move = no(px, () => Math.hypot(px - s.x, py - s.y));
    const row = Float32Array.from([s.x, Math.abs(s.y), Math.hypot(dx, s.y), Math.atan2(Math.abs(s.y), dx) * 180 / Math.PI, s.sh, s.df, Math.max(-3, Math.min(3, s.sd)), Math.min(s.p, 4), s.s % 1200, s.reb, s.rush, s.cross,
      ...TYPES.map((t) => +(s.t === t)), no(gap, (g) => Math.min(g, 60)), move, no(gap, (g) => move / Math.max(g, 1)), no(px, (v) => v), no(py, (v) => (s.y >= 0 ? v : -v)), no(same, (v) => v), ...KINDS.map((k) => +(kind === k))]);
    return trees(row, m);
  }
  const trees = (row, m) => {   // any model of this shape; another league brings its own facts and trees (zone-leagues.js)
    let z = m.base;
    for (let t of m.trees) { while (typeof t === "object") { const v = row[t[0]]; t = (v !== v ? t[4] : v < t[1]) ? t[2] : t[3]; } z += t; }
    return 1 / (1 + Math.exp(-z));
  };
  root.LIVE_READ = { game, xg, trees };
})(globalThis);
