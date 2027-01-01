/* The clubs' colors on GoalieZone, and the plain line round each Depth Charts panel (dossier-frame.css).
   GRP_SKIN.metal is every club's [main, second] color; GRP_SKIN(el) returns { light(club) }, which puts the line in that club's color. */
window.GRP_SKIN = (() => {
  // [frame, second color]: official colors lifted until they read on the dark page; a club with a navy or black first color may use its second
  const METAL = {
    ANA: ["#f2592a", "#c9a46a"], BOS: ["#ffb81c", "#fff"], BUF: ["#3f7be8", "#ffb81c"], CAR: ["#e8263f", "#c2c9cc"], CBJ: ["#4c7fd0", "#e8263f"], CGY: ["#e8263f", "#f1be48"],
    CHI: ["#e8263f", "#fff"], COL: ["#b8486a", "#5b9bd5"], DAL: ["#1fb56a", "#c2c9cc"], DET: ["#ee2b45", "#fff"], EDM: ["#f2592a", "#5b8deb"], FLA: ["#e8263f", "#d0ae6c"],
    LAK: ["#b9c2c6", "#fff"], MIN: ["#3e9a72", "#eac04a"], MTL: ["#db2f45", "#5b8deb"], NJD: ["#e8263f", "#fff"], NSH: ["#ffb81c", "#fff"], NYI: ["#fc5a14", "#5b8deb"],
    NYR: ["#3f72ea", "#f0374f"], OTT: ["#e8263f", "#d0ae6c"], PHI: ["#f2592a", "#fff"], PIT: ["#ffb81c", "#fff"], SEA: ["#9cdbd9", "#e9a0ae"], SJS: ["#12a3b8", "#f08a24"],
    STL: ["#2c93ee", "#ffb81c"], TBL: ["#4f86e8", "#fff"], TOR: ["#4f86e8", "#fff"], UTA: ["#6cace4", "#fff"], VAN: ["#22b066", "#5b8deb"], VGK: ["#d6a32c", "#c2c9cc"],
    WPG: ["#4a92de", "#c2c9cc"], WSH: ["#e8263f", "#fff"], UFA: ["#d9b872", "#fff3cd"],
  };
  const frame = (el) => { el.classList.add("dos"); return { light: (club) => el.style.setProperty("--metal", (METAL[club] || METAL.UFA)[0]) }; };
  frame.metal = METAL;
  return frame;
})();
