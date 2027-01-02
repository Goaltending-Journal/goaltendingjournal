/* Video for each NHL game (Goldy, 2027-01-01). Official links only: GoalieZone never copies, hosts or plays a video.
     ZONE_HIGHLIGHTS.film(g)   { recap, condensed } for a game from the relay's /score, or null for each one the NHL hasn't posted. A goal's own clip is s.clip (live-read.js)
   Members could send in saves for a few hours; Goldy took that out the same night "for now". It is all in PR #315 if it comes back. */
(() => {
  const nhl = (p) => (/^\/video\/[\w-]+$/.test(p || "") ? "https://www.nhl.com" + p : null);
  window.ZONE_HIGHLIGHTS = { film: (g) => ({ recap: nhl(g.threeMinRecap), condensed: nhl(g.condensedGame) }) };
})();
