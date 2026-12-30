/* The goalie sweaters, drawn once for the depth charts, Daily Moves, the Injury Tracker (nhl-teams-panel.js) and the NHL Goalie Zone (zone.js).
   GRP_JERSEY.art(colors, number) is the small one, .jersey(colors, number, name) the big one with the last name; colors come from team-colours.json. */
window.GRP_JERSEY = (() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`); let uid = 0;
  // A small goalie-cut sweater from the back, in the club's colours with the goalie's number (Goldy, 2026-12-24). Our own drawing: no crest, no logo, no name.
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  // Goalie cut: broad dropped shoulders, wide sleeves and cuffs, and a body that flares to the hem over the chest protector
  const BODY = "M22.5 4.5Q30 8.5 37.5 4.5L48.5 7.5Q51 8.5 52.3 11L59 25.5 47.8 31.5 45 26.5 48 42Q30 45.8 12 42L15 26.5 12.2 31.5 1 25.5 7.7 11Q9 8.5 11.5 7.5Z", BANDS = "M1.6 20.9 14.4 27.5M58.4 20.9 45.6 27.5M10 36.2Q30 39.8 50 36.2";
  // The one sweater drawing: the depth charts, Daily Moves and the Injury Tracker all use it
  function art(k, n) {
    const light = lum(k.primary) > .3, far = (lum(k.primary) + .05) / (lum(k.secondary) + .05) > 2, ink = !light ? "#fff" : far ? k.secondary : "#0d1211", trim = k.secondary, u = `tmJ${uid++}`;
    return `<defs><clipPath id="${u}"><path d="${BODY}"/></clipPath><linearGradient id="${u}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset=".62" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>
      <g clip-path="url(#${u})"><path d="${BODY}" fill="${k.primary}"/><path d="${BANDS}" fill="none" stroke="#fff" stroke-width="5.4"/><path d="${BANDS}" fill="none" stroke="${trim.toUpperCase() === "#FFFFFF" ? k.primary : trim}" stroke-width="2.6"/><path d="${BODY}" fill="url(#${u}g)"/></g>
      <path class="ol" d="${BODY}"/><path d="M22.5 4.5Q30 8.5 37.5 4.5" fill="none" stroke="${trim.toUpperCase() === "#000000" ? "#fff" : trim}" stroke-width="1.8" stroke-linecap="round"/>
      ${n ? `<text x="30" y="30" text-anchor="middle" fill="${ink}" stroke="${light || lum(trim) > .25 ? "none" : trim}">${n}</text>` : ""}`;
  }
  // The big jersey, with the goalie's last name (Goldy, 2026-12-30: last names on the jerseys are fine), a shoulder yoke, seams and folds
  function jersey(k, n, name) {
    const light = lum(k.primary) > .3, ink = !light ? "#fff" : (lum(k.primary) + .05) / (lum(k.secondary) + .05) > 2 ? k.secondary : "#0d1211", trim = k.secondary.toUpperCase() === "#FFFFFF" ? k.primary : k.secondary, u = `tmB${uid++}`, last = String(name).split(" ").slice(1).join(" ").toUpperCase(), edge = light || lum(k.secondary) > .25 ? "none" : k.secondary;
    return `<svg class="grp-big" viewBox="-2 1 64 47" role="img" aria-label="${esc(name)}${n ? `, number ${n}` : ""}"><defs><clipPath id="${u}"><path d="${BODY}"/></clipPath><linearGradient id="${u}g"><stop stop-opacity=".42"/><stop offset=".24" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset=".76" stop-opacity=".1"/><stop offset="1" stop-opacity=".46"/></linearGradient><linearGradient id="${u}v" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient></defs>
      <g clip-path="url(#${u})"><path d="${BODY}" fill="${k.primary}"/><path d="M0 0H60V8.6Q30 14.5 0 8.6Z" fill="${trim}" opacity=".5"/><path d="${BANDS}" fill="none" stroke="#fff" stroke-width="5.4"/><path d="${BANDS}" fill="none" stroke="${trim}" stroke-width="2.6"/><path d="${BODY}" fill="url(#${u}g)"/><path d="${BODY}" fill="url(#${u}v)"/>
      <path d="M16 27Q18 33 16.5 41M44 27Q42 33 43.5 41M22 37Q23 40 22.5 43M37 38Q36 40 36.5 43M8 14Q10 19 9 24M52 14Q50 19 51 24" fill="none" stroke="#000" stroke-width=".9" opacity=".2" stroke-linecap="round"/><path d="M14 9.5Q13 18 15 26.5M46 9.5Q47 18 45 26.5" fill="none" stroke="#fff" stroke-width=".3" stroke-dasharray=".9 .7" opacity=".5"/></g>
      <path class="ol" d="${BODY}"/><path d="M22.5 4.5Q30 8.5 37.5 4.5" fill="none" stroke="${trim.toUpperCase() === "#000000" ? "#fff" : trim}" stroke-width="1.6" stroke-linecap="round"/>
      <text class="nb" x="30" y="15.6" text-anchor="middle" font-size="${Math.min(4.9, 31 / (last.length * .66 || 1)).toFixed(2)}" fill="${ink}" stroke="${edge}">${esc(last)}</text>${n ? `<text class="no" x="30" y="32.5" text-anchor="middle" fill="${ink}" stroke="${edge}">${n}</text>` : ""}</svg>`;
  }
  return { BODY, art, jersey };
})();
