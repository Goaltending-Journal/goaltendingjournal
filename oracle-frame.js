/* The Oracles frame (Goldy's pick C, 2026-12-25): cut corners, a gold rail along the top and a bar on each side, fading toward the
   bottom. Drawn to the frame's own size, so nothing stretches. The raised part of the rail sits over the open tab and slides with it. */
(function () {
  const el = document.querySelector(".o3m"), tabs = el && el.querySelector(".or-tabs"); if (!tabs) return;
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), on = document.createElement("i");
  svg.setAttribute("class", "o3-frame"); svg.setAttribute("aria-hidden", "true"); on.className = "o3-on"; on.setAttribute("aria-hidden", "true");
  el.append(svg, on);
  const CUT = 24;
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
    let h = `<defs><linearGradient id="o3-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}"><stop offset="0" stop-color="var(--fr)"/><stop offset=".45" stop-color="var(--fr)" stop-opacity=".45"/><stop offset="1" stop-color="var(--fr)" stop-opacity=".25"/></linearGradient></defs>`
      + `<path d="M${CUT} .5H${W - CUT}L${W - .5} ${CUT}V${H - CUT}L${W - CUT} ${H - .5}H${CUT}L.5 ${H - CUT}V${CUT}Z" fill="none" stroke="url(#o3-fade)" stroke-width="1.4"/>`;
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
