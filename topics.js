/* The nine research topics, in legend order, and the colour key for each researcher (their first topic in researchers-data.js).
   Shared by the homepage sphere (constellation.js) and the Researcher Network Map on research.html, so both show the same
   people in the same colours. The colours themselves are the --t-* tokens in site-nav.css. */
window.GRJ_TOPICS = [
  ["hip", "Hip & Groin"], ["inj", "Injury & Safety"], ["eq", "Equipment"],
  ["vis", "Vision & Anticipation"], ["phy", "Physiology & Training"],
  ["bio", "Movement & Biomechanics"], ["psy", "Psychology & Cognition"],
  ["dev", "Development & Coaching"], ["stats", "Performance Analytics"]
];
(function () {
  // Names match case-insensitively: researchers-data.js still writes "Hip & groin" while the labels are title case (Goldy, 2026-12-02)
  const key = Object.fromEntries(window.GRJ_TOPICS.map(([k, n]) => [n.toLowerCase(), k]));
  window.grjTopicKey = (name) => key[String(name || "").toLowerCase()] || null;
  window.grjPersonKey = (p) => window.grjTopicKey((p.tp || [])[0]) || "hip";
})();
