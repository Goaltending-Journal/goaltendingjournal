/* The NHL Depth Charts' frame (Goldy, 2026-12-25: "Goal light", version B): each club's own metal, light and wash, with a goal lamp that sits
   over the open club. Opening a club pulses the lamp softly and runs a glint along the top edge. Drawn to the frame's own size.
   Styles: dossier-frame.css. GRP_LAMP(el, { over: () => the open tile, lamp: false for a frame with none }) returns { light(club) } */
window.GRP_LAMP = (() => {
  // [frame, small marks]: official colours lifted until they read on the dark page; a club with a navy or black first colour may use its second
  const METAL = {
    ANA: ["#f2592a", "#c9a46a"], BOS: ["#ffb81c", "#fff"], BUF: ["#3f7be8", "#ffb81c"], CAR: ["#e8263f", "#c2c9cc"], CBJ: ["#4c7fd0", "#e8263f"], CGY: ["#e8263f", "#f1be48"],
    CHI: ["#e8263f", "#fff"], COL: ["#b8486a", "#5b9bd5"], DAL: ["#1fb56a", "#c2c9cc"], DET: ["#ee2b45", "#fff"], EDM: ["#f2592a", "#5b8deb"], FLA: ["#e8263f", "#d0ae6c"],
    LAK: ["#b9c2c6", "#fff"], MIN: ["#3e9a72", "#eac04a"], MTL: ["#db2f45", "#5b8deb"], NJD: ["#e8263f", "#fff"], NSH: ["#ffb81c", "#fff"], NYI: ["#fc5a14", "#5b8deb"],
    NYR: ["#3f72ea", "#f0374f"], OTT: ["#e8263f", "#d0ae6c"], PHI: ["#f2592a", "#fff"], PIT: ["#ffb81c", "#fff"], SEA: ["#9cdbd9", "#e9a0ae"], SJS: ["#12a3b8", "#f08a24"],
    STL: ["#2c93ee", "#ffb81c"], TBL: ["#4f86e8", "#fff"], TOR: ["#4f86e8", "#fff"], UTA: ["#6cace4", "#fff"], VAN: ["#22b066", "#5b8deb"], VGK: ["#d6a32c", "#c2c9cc"],
    WPG: ["#4a92de", "#c2c9cc"], WSH: ["#e8263f", "#fff"], UFA: ["#d9b872", "#fff3cd"],
  };
  const SHEEN = [[0, "lo"], [0.12, "hi"], [0.25, "k"], [0.5, "top"], [0.7, "lo"], [0.9, "hi"], [1, "lo"]];   // uneven on purpose, the way metal catches light
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 881px)");
  let n = 0;
  const frame = (el, { over, lamp = true } = {}) => {
    const id = "dos" + ++n, svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), bits = document.createElement("div");
    svg.setAttribute("class", "dos-frame"); svg.setAttribute("aria-hidden", "true");
    bits.className = "dos-bits"; bits.setAttribute("aria-hidden", "true"); bits.innerHTML = `${lamp ? '<div class="dos-lamp"><b></b></div>' : ""}<i class="dos-glint"></i>`;
    el.classList.add("dos"); el.append(svg, bits);
    const bulb = bits.querySelector(".dos-lamp"), glint = bits.querySelector(".dos-glint");
    let was = null;
    function place() {
      const b = bulb && over && over(); if (!b) return;
      const f = el.getBoundingClientRect(), r = b.getBoundingClientRect();
      bulb.style.left = Math.max(26, Math.min((r.left + r.right) / 2 - f.left, f.width - 26)) + "px";
    }
    function draw() {
      const W = el.offsetWidth, H = el.offsetHeight; if (!W || !H) return;
      const path = (d, c, w, o = 1, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" ${x}/>`, deep = Math.min(H * 0.6, 520);
      svg.setAttribute("width", W); svg.setAttribute("height", H);
      let h = `<defs><linearGradient id="${id}-down" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}"><stop offset="0" stop-color="var(--k)"/><stop offset=".45" stop-color="var(--k)" stop-opacity=".5"/><stop offset="1" stop-color="var(--k)" stop-opacity=".2"/></linearGradient>`
        + `<linearGradient id="${id}-sheen" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0">${SHEEN.map(([at, t]) => `<stop offset="${at}" stop-color="var(--${t})"/>`).join("")}</linearGradient>`
        + `<linearGradient id="${id}-glow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${Math.min(H, 700)}"><stop offset="0" stop-color="var(--k)"/><stop offset="1" stop-color="var(--k)" stop-opacity="0"/></linearGradient>`
        + `<filter id="${id}-soft" filterUnits="userSpaceOnUse" x="-40" y="-40" width="${W + 80}" height="${deep + 80}"><feGaussianBlur stdDeviation="9"/></filter></defs>`
        + path(`M0 ${deep}V0H${W}V${deep}`, `url(#${id}-glow)`, 10, "var(--glow)", `filter="url(#${id}-soft)"`)
        + path(`M.5 .5H${W - 0.5}V${H - 0.5}H.5Z`, `url(#${id}-down)`, 1.6) + path(`M0 0H${W}`, `url(#${id}-sheen)`, 3);
      for (const [x, d] of [[0, 1], [W, -1]]) {
        h += path(`M${x + d * 9} 25V9H${x + d * 25}`, "var(--k2)", 2.2) + path(`M${x + d * 9} ${H - 20}V${H - 9}H${x + d * 20}`, "var(--out)", 1.4, 0.5);
        if (!wide.matches || H < 420) continue;   // the outer marks need the page's side margin
        const y = Math.min(H * 0.36, 250), o = x - d * 13;
        for (let i = 0; i < 5; i++) h += `<circle cx="${o}" cy="${70 + i * 20 + (i ? 14 : 0)}" r="3" fill="none" stroke="var(--k)" stroke-width="1.6"/>`;
        h += `<rect x="${o - 3.5}" y="${y}" width="7" height="7" fill="var(--out)"/>` + path(`M${o} ${y + 7}V${y + 170}h${d * 13}`, "var(--out)", 1.3, 0.6);
      }
      svg.innerHTML = h; place();
    }
    function light(club) {
      const [k, k2] = METAL[club] || METAL.UFA;
      el.style.setProperty("--metal", k); el.style.setProperty("--mark", k2); place();
      if (was && was !== club && !calm.matches && el.animate) {
        glint.animate([{ left: "-8%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { left: "92%", opacity: 0 }], { duration: 1300, easing: "cubic-bezier(.3,.1,.3,1)" });
        if (bulb) bulb.animate([1, 1.5, 1.05, 1.25, 1].map((b) => ({ filter: `brightness(${b})` })), { duration: 1500, easing: "ease-in-out" });   // two slow pulses, never a strobe
      }
      was = club;
    }
    draw(); new ResizeObserver(draw).observe(el); wide.addEventListener("change", draw);
    if (document.fonts) document.fonts.ready.then(place);
    return { light };
  };
  frame.metal = METAL;   // goalie-wire.js uses the same club colors
  return frame;
})();
