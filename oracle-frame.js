/* The Oracles frame (Goldy's picks C and "Gilded", 2026-12-25): cut corners in gold leaf with a faint second line inside, a gold rail along the top and a bar on each side, fading toward the
   bottom. Drawn to the frame's own size, so nothing stretches. The raised part of the rail sits over the open tab and slides with it. */
(function () {
  const el = document.querySelector(".o3m"), tabs = el && el.querySelector(".or-tabs"); if (!tabs) return;
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), on = document.createElement("i");
  svg.setAttribute("class", "o3-frame"); svg.setAttribute("aria-hidden", "true"); on.className = "o3-on"; on.setAttribute("aria-hidden", "true");
  el.append(svg, on);
  const CUT = 24, LEAF = [[0, "lo"], [0.07, "hi"], [0.13, "mid"], [0.3, "lo"], [0.42, "mid"], [0.5, "hi"], [0.57, "mid"], [0.72, "lo"], [0.88, "hi"], [1, "lo"]];   // uneven on purpose, the way leaf catches light
  function rail() {   // over the open tab, kept inside the frame when the tabs scroll on a phone
    const b = tabs.querySelector('[aria-selected="true"]'); if (!b) return;
    const f = el.getBoundingClientRect(), t = tabs.getBoundingClientRect(), r = b.getBoundingClientRect();
    const x0 = Math.max(r.left, t.left, f.left + CUT + 8), x1 = Math.min(r.right, t.right, f.right - CUT - 8);
    on.style.left = x0 - f.left + "px"; on.style.width = Math.max(0, x1 - x0) + "px";
  }
  function draw() {
    const W = el.offsetWidth, H = el.offsetHeight, w = innerWidth > 880 ? el.querySelector(".o3-rail").offsetWidth : 0;
    const top = Math.min(H * 0.17, 160), bar = Math.min(H * 0.14, 130), P = (d, k, o) => `<path d="${d}" fill="none" stroke="var(--fr)" stroke-width="${k}" opacity="${o || 1}"/>`;
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    const box = (i, c) => `M${c} ${i}H${W - c}L${W - i} ${c}V${H - c}L${W - c} ${H - i}H${c}L${i} ${H - c}V${c}Z`;
    const stop = ([at, tone]) => `<stop offset="${at}" stop-color="var(--leaf-${tone})"/>`;
    let h = `<defs><linearGradient id="o3-leaf" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${Math.min(H, 1000) * 0.35}">${LEAF.map(stop).join("")}</linearGradient>`
      + `<linearGradient id="o3-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient>`
      + `<mask id="o3-down" maskUnits="userSpaceOnUse" x="-4" y="-4" width="${W + 8}" height="${H + 8}"><rect x="-4" y="-4" width="${W + 8}" height="${H + 8}" fill="url(#o3-fade)"/></mask></defs>`
      + `<g fill="none" stroke="url(#o3-leaf)" mask="url(#o3-down)"><path d="${box(0.5, CUT)}" stroke-width="2"/><path d="${box(6, CUT + 2.5)}" stroke-width=".7" opacity=".45"/></g>`;
    for (const [x, a] of [[0, 1], [W, -1]]) {
      h += P(`M${x} ${top}v${bar}`, 5);
      if (w) for (let i = 0; i < 5; i++) h += `<circle cx="${x + a * 9}" cy="${CUT + 22 + i * 9}" r="${2.1 - i * 0.25}" fill="var(--fr)" opacity="${1 - i * 0.17}"/>`;
    }
    svg.innerHTML = h; rail();
  }
  draw(); new ResizeObserver(draw).observe(el);
  new MutationObserver(rail).observe(tabs, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
  tabs.addEventListener("scroll", rail, { passive: true });
  tabs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && tabs.scrollWidth > tabs.clientWidth) tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); });
  if (document.fonts) document.fonts.ready.then(rail);
})();
