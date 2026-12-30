/* The gilded frame (Goldy, 2026-12-25; first on the Oracles): gold leaf with a finer line outside it, fading toward the
   bottom. The outer line opens at each cut corner for the three dots of the GRP ring logo (Goldy, 2026-12-29). Drawn to the frame's own size, so nothing stretches. A raised piece of the
   top rail sits over whatever is open and slides with it. Styles: gilded-frame.css.
   GRP_GILD(el, { over: () => the open tab or tile, within: its scrolling row }) returns { rail } */
window.GRP_GILD = (() => {
  const CUT = 24, LEAF = [[0, "lo"], [0.07, "hi"], [0.13, "mid"], [0.3, "lo"], [0.42, "mid"], [0.5, "hi"], [0.57, "mid"], [0.72, "lo"], [0.88, "hi"], [1, "lo"]];   // uneven on purpose, the way leaf catches light
  let n = 0;
  return (el, { over, within } = {}) => {
    const id = "gild" + ++n, svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), on = document.createElement("i");
    svg.setAttribute("class", "gild-frame"); svg.setAttribute("aria-hidden", "true"); on.className = "gild-on"; on.setAttribute("aria-hidden", "true");
    el.classList.add("gild"); el.append(svg); if (over) el.append(on);
    function rail() {   // kept inside the frame, also when a row of tabs scrolls on a phone
      const b = over && over(); if (!b) return;
      const f = el.getBoundingClientRect(), t = within ? within.getBoundingClientRect() : f, r = b.getBoundingClientRect();
      const lo = f.left + CUT + 8, hi = f.right - CUT - 8; let x0 = Math.max(r.left, t.left, lo), x1 = Math.min(r.right, t.right, hi);
      if (!within && x1 - x0 < 60) { x0 = Math.max(lo, Math.min(x0, hi - 60)); x1 = x0 + 60; }   // the first and last tiles sit over a cut corner
      on.style.left = x0 - f.left + "px"; on.style.width = Math.max(0, x1 - x0) + "px";
    }
    function draw() {
      const W = el.offsetWidth, H = el.offsetHeight; if (!W || !H) return;
      svg.setAttribute("width", W); svg.setAttribute("height", H);
      const K = 0.19, at = (CUT + 0.5) / 2, d = 53.7 * K * Math.SQRT1_2, dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * K}"/>`;   // K scales the ring logo's own dots: 24, 9 and 53.7 apart
      const box = (i, c) => `M${c} ${i}H${W - c}L${W - i} ${c}V${H - c}L${W - c} ${H - i}H${c}L${i} ${H - c}V${c}Z`;
      const stop = ([at, tone]) => `<stop offset="${at}" stop-color="var(--leaf-${tone})"/>`;
      let h = `<defs><linearGradient id="${id}-leaf" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${Math.min(H, 1000) * 0.35}">${LEAF.map(stop).join("")}</linearGradient>`
        + `<linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".42"/></linearGradient>`
        + `<mask id="${id}-down" maskUnits="userSpaceOnUse" x="-12" y="-12" width="${W + 24}" height="${H + 24}"><rect x="-12" y="-12" width="${W + 24}" height="${H + 24}" fill="url(#${id}-fade)"/></mask></defs>`
        + `<g fill="none" stroke="url(#${id}-leaf)" mask="url(#${id}-down)"><path d="M${CUT + 2} .5H${W - CUT - 2}M${W - 0.5} ${CUT + 2}V${H - CUT - 2}M${W - CUT - 2} ${H - 0.5}H${CUT + 2}M.5 ${H - CUT - 2}V${CUT + 2}" stroke-width="2" stroke-linecap="round"/><path d="${box(-9, CUT - 3.7)}" stroke-width=".9" opacity=".7"/></g><g fill="var(--leaf-mid)">`;
      for (const [x, y, u] of [[at, at, -1], [W - at, at, 1], [at, H - at, 1], [W - at, H - at, -1]]) h += dot(x, y, 24) + dot(x - d, y - d * u, 9) + dot(x + d, y + d * u, 9);
      h += "</g>";
      svg.innerHTML = h; rail();
    }
    draw(); new ResizeObserver(draw).observe(el);
    if (document.fonts) document.fonts.ready.then(rail);
    return { rail };
  };
})();
