/* The Oracles' gilded frame (gilded-frame.js): the raised gold piece sits over the open tab. */
(function () {
  const el = document.querySelector(".o3m"), tabs = el && el.querySelector(".or-tabs"); if (!tabs) return;
  const { rail } = GRP_GILD(el, { over: () => tabs.querySelector('[aria-selected="true"]'), within: tabs });
  new MutationObserver(rail).observe(tabs, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
  tabs.addEventListener("scroll", rail, { passive: true });
  tabs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && tabs.scrollWidth > tabs.clientWidth) tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); });
})();
