/* Reads one game of the NHL's live play-by-play into the shots each goalie has faced, with our own expected goals on every shot.
   The same reading and the same model as build_impact.py (read_game, features, xg); test_live_read.py checks that the two agree. */
(function (root) {
  const secs = (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const TYPES = ["wrist", "snap", "slap", "backhand", "tip-in", "deflected", "wrap-around"];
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
      if (goal && own != null) goals.push({ s: (n - 1) * 1200 + t, home: +(own === hid) });
      if (g == null || own == null) { hs = nh; as = na; continue; }   // empty net
      const byHome = own === hid, s = { g, p: n, s: (n - 1) * 1200 + t, goal: +goal, home: +!byHome, x: null, by: who[d.shootingPlayerId || d.scoringPlayerId] || "" };
      if (goal && /^https:\/\/(www\.)?nhl\.com\//.test(d.highlightClipSharingUrl || "")) s.clip = d.highlightClipSharingUrl;
      if (d.xCoord != null && d.yCoord != null) {
        const side = play.homeTeamDefendingSide, net = side === "left" || side === "right" ? (byHome ? (side === "right" ? "left" : "right") : side) : d.xCoord > 0 ? "right" : "left", f = net === "left" ? -1 : 1;
        const x = d.xCoord * f, y = d.yCoord * f, sc = /^\d{4}$/.test(play.situationCode || "") ? play.situationCode : "1551", a = +sc[1], h = +sc[2];
        let reb = 0, rush = 0, cross = 0;
        if (before && (before.periodDescriptor || {}).number === n) {
          const t0 = secs(before.timeInPeriod), b = before.details || {}, gap = t - t0;
          if (t0 != null && gap >= 0 && gap <= 4) {
            if (["shot-on-goal", "missed-shot", "blocked-shot"].includes(before.typeDescKey) && gap <= 3 && b.eventOwnerTeamId === own) reb = 1;
            if (b.xCoord != null && b.yCoord != null) { const bx = b.xCoord * f, by = b.yCoord * f; if (bx < 25) rush = 1; else if (gap <= 3 && Math.abs(by) >= 3 && Math.abs(y) >= 3 && by > 0 !== y > 0) cross = 1; }
          }
        }
        Object.assign(s, { x, y, t: d.shotType || "", sh: byHome ? h : a, df: byHome ? a : h, sd: byHome ? hs - as : as - hs, reb, rush, cross });
      }
      shots.push(s); hs = nh; as = na;
    }
    return { id: p.id, home: home.abbrev, away: away.abbrev, goalies, shots, goals, code };
  }
  function xg(s, m) {
    const dist = Math.min(Math.max(Math.hypot(89 - s.x, s.y), 1), 100), ang = Math.atan2(Math.abs(s.y), Math.max(Math.abs(89 - s.x), .1)) * 180 / Math.PI / 90, adv = s.sh - s.df, sd = Math.max(-3, Math.min(3, s.sd));
    const f = { logd: Math.log(dist), ang, ang2: ang * ang, behind: +(s.x > 89), reb: s.reb, rush: s.rush, cross: s.cross, pp: +(adv > 0), sh: +(adv < 0), ev_other: +(adv === 0 && s.sh < 5), lead: +(sd > 0), trail: +(sd < 0), p3: +(s.p === 3), ot: +(s.p > 3) };
    [[0, 10], [10, 20], [20, 30], [30, 40], [40, 55]].forEach(([a, b]) => (f[`d${a}`] = +(a <= dist && dist < b))); TYPES.forEach((t) => (f[`t_${t}`] = +(s.t === t)));
    return 1 / (1 + Math.exp(-m.coef.reduce((z, c, i) => z + c * f[m.features[i]], m.intercept)));
  }
  root.LIVE_READ = { game, xg };
})(globalThis);
