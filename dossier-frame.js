/* The NHL Depth Charts' frame and its skins (Goldy, 2026-12-29): one design dresses all 32 clubs, in each club's own color. A skin is two images,
   skins/<name>-tint.webp (its shape, painted in the club's color) and skins/<name>-shade.webp (the metal's shadows and highlights), rendered in
   Blender and cut into eight pieces by dossier-frame.css, so it fits any size. A bright run on the top edge sits under the open club; opening one
   runs a glint along it. To add a skin: its two images, one line in dossier-frame.css and a button in the Skins row in goalies.html.
   GRP_SKIN(el, { over: () => the open tile, left out for a frame with no bright run }) returns { light(club) } */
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
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), sec = document.getElementById("tmSec"), pick = document.getElementById("tmSkins"), all = [];
  const names = pick ? [...pick.querySelectorAll("button")].map((b) => b.dataset.skin) : [];
  const frame = (el, { over } = {}) => {
    const box = document.createElement("div"); box.className = "dos-frame"; box.setAttribute("aria-hidden", "true");
    box.innerHTML = `<div class="dos-cut">${"<i></i>".repeat(8)}</div>${over ? '<b class="dos-spot"></b>' : ""}<b class="dos-glint"></b>`;
    el.classList.add("dos"); el.append(box);
    const cut = box.firstChild, spot = box.querySelector(".dos-spot"), glint = box.querySelector(".dos-glint");
    let was = null;
    function place() {
      const b = spot && over(); if (!b) return;
      const f = el.getBoundingClientRect(), r = b.getBoundingClientRect();
      spot.style.left = Math.max(40, Math.min((r.left + r.right) / 2 - f.left, f.width - 40)) + "px";
    }
    function gleam() {
      if (calm.matches || !el.animate) return;
      glint.animate([{ left: "-8%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { left: "92%", opacity: 0 }], { duration: 1300, easing: "cubic-bezier(.3,.1,.3,1)" });
      if (spot) spot.animate([1, 1.5, 1.05, 1.25, 1].map((b) => ({ filter: `brightness(${b})` })), { duration: 1500, easing: "ease-in-out" });   // two slow pulses, never a strobe
    }
    function light(club) {
      const [k, k2] = METAL[club] || METAL.UFA;
      el.style.setProperty("--metal", k); el.style.setProperty("--mark", k2); place();
      if (was && was !== club) gleam();
      was = club;
    }
    new ResizeObserver(place).observe(el);
    if (document.fonts) document.fonts.ready.then(place);
    all.push(() => { if (!calm.matches && cut.animate) cut.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" }); gleam(); });
    return { light };
  };
  // the Skins row above the tiles: every visitor's pick is kept on their own device
  function wear(name) {
    sec.dataset.skin = name;
    for (const b of pick.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.skin === name);
  }
  if (sec && pick) {
    let kept = null; try { kept = localStorage.getItem("grp-skin"); } catch {}
    if (names.includes(kept)) wear(kept);
    pick.addEventListener("click", (e) => {
      const b = e.target.closest("button"), name = b && b.dataset.skin; if (!name || sec.dataset.skin === name) return;
      try { localStorage.setItem("grp-skin", name); } catch {}
      wear(name); all.forEach((f) => f());
    });
    const load = (e) => { const b = e.target.closest && e.target.closest("button"); if (b) for (const k of ["tint", "shade"]) new Image().src = `skins/${b.dataset.skin}-${k}.webp`; };
    pick.addEventListener("pointerover", load); pick.addEventListener("focusin", load);
  }
  frame.metal = METAL;   // goalie-wire.js uses the same club colors
  return frame;
})();
