/* The goalie sweaters, drawn once for every GoalieZone view: the games (zone.js), Depth Charts and Goalie Radar (nhl-teams-panel.js), My Vault and the Share pictures.
   GRP_JERSEY.art(colors, number) is the small one, .jersey(colors, number, name) the big one with the last name; colors come from team-colours.json. Also how names are written: .last(name) and .short(name, names). */
window.GRP_JERSEY = (() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`); let uid = 0;
  // A small goalie-cut sweater from the back, in the club's colours with the goalie's number (Goldy, 2026-12-24). Our own drawing: no crest, no logo.
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  // Goalie cut: broad dropped shoulders, wide sleeves and cuffs, and a body that flares to the hem over the chest protector
  const BODY = "M22.5 4.5Q30 8.5 37.5 4.5L48.5 7.5Q51 8.5 52.3 11L59 25.5 47.8 31.5 45 26.5 48 42Q30 45.8 12 42L15 26.5 12.2 31.5 1 25.5 7.7 11Q9 8.5 11.5 7.5Z", BANDS = "M1.6 20.9 14.4 27.5M58.4 20.9 45.6 27.5M10 36.2Q30 39.8 50 36.2";
  // The one drawing for every view (Goldy, 2026-12-31: "ensure the jerseys all match"): a shoulder yoke, club bands, seams and folds. With a name it is the big jersey, last name over the number
  // (Goldy, 2026-12-30: last names on the jerseys are fine); without one it is the small jersey beside a name, and the number sits a little higher
  function art(k, n, name) {
    const light = lum(k.primary) > .3, ink = !light ? "#fff" : (lum(k.primary) + .05) / (lum(k.secondary) + .05) > 2 ? k.secondary : "#0d1211", trim = k.secondary.toUpperCase() === "#FFFFFF" ? k.primary : k.secondary, u = `tmJ${uid++}`, edge = light || lum(k.secondary) > .25 ? "none" : k.secondary, back = name == null ? "" : last(name);
    return `<defs><clipPath id="${u}"><path d="${BODY}"/></clipPath><linearGradient id="${u}g"><stop stop-opacity=".42"/><stop offset=".24" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset=".76" stop-opacity=".1"/><stop offset="1" stop-opacity=".46"/></linearGradient><linearGradient id="${u}v" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient></defs>
      <g clip-path="url(#${u})"><path d="${BODY}" fill="${k.primary}"/><path d="M0 0H60V8.6Q30 14.5 0 8.6Z" fill="${trim}" opacity=".5"/><path d="${BANDS}" fill="none" stroke="#fff" stroke-width="5.4"/><path d="${BANDS}" fill="none" stroke="${trim}" stroke-width="2.6"/><path d="${BODY}" fill="url(#${u}g)"/><path d="${BODY}" fill="url(#${u}v)"/>
      <path d="M16 27Q18 33 16.5 41M44 27Q42 33 43.5 41M22 37Q23 40 22.5 43M37 38Q36 40 36.5 43M8 14Q10 19 9 24M52 14Q50 19 51 24" fill="none" stroke="#000" stroke-width=".9" opacity=".2" stroke-linecap="round"/><path d="M14 9.5Q13 18 15 26.5M46 9.5Q47 18 45 26.5" fill="none" stroke="#fff" stroke-width=".3" stroke-dasharray=".9 .7" opacity=".5"/></g>
      <path class="ol" d="${BODY}"/><path d="M22.5 4.5Q30 8.5 37.5 4.5" fill="none" stroke="${trim.toUpperCase() === "#000000" ? "#fff" : trim}" stroke-width="1.6" stroke-linecap="round"/>
      ${name == null ? "" : `<text class="nb" x="30" y="15.6" text-anchor="middle" font-size="${Math.min(4.9, 31 / (back.length * .66 || 1)).toFixed(2)}" fill="${ink}" stroke="${edge}">${esc(back)}</text>`}${n ? `<text class="no" x="30" y="${name == null ? 30 : 32.5}" text-anchor="middle" fill="${ink}" stroke="${edge}">${n}</text>` : ""}`;
  }
  const jersey = (k, n, name) => `<svg class="grp-big" viewBox="-2 1 64 47" role="img" aria-label="${esc(name)}${n ? `, number ${n}` : ""}">${art(k, n, String(name))}</svg>`;
  // Names on every GoalieZone view: the last name in capitals (Goldy, 2026-12-31: "only last names, all capitalized"). short() adds an initial, or the first name, only when two goalies in the same list share a last name
  const last = (n) => (String(n ?? "").split(" ").slice(1).join(" ") || String(n ?? "")).toUpperCase();
  const short = (n, list) => { const same = list.filter((x) => x && x !== n && x.includes(" ") && last(x) === last(n)); return !same.length ? last(n) : `${same.some((x) => x[0] === n[0]) ? n.split(" ")[0].toUpperCase() : `${n[0]}.`} ${last(n)}`; };
  // the one address for a goalie's NHL headshot, shared by the Season Oracle and the rest of GoalieZone, so a picture loads once (Goldy, 2027-01-01). It stays on the NHL's server
  const mug = (season, team, id) => (id && /^\d{8}$/.test(season) && /^[A-Z]{3}$/.test(team) ? `https://assets.nhle.com/mugs/nhl/${season}/${team}/${+id}.png` : "");
  return { BODY, art, jersey, last, short, mug };
})();
