/* One study search for the whole Oracles page: the Master Oracle's box and the Study Database match studies the same way
   (Goldy, 2026-12-25). It looks at the title, every author (not only the first), journal, DOI, PubMed ID and year, and it
   ignores case and accents, so "magnusson" finds a co-author and "worner" finds Wörner. */
(function () {
  const norm = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ß/g, "ss").replace(/[‐‑–—]/g, "-");
  const authorsOf = (r) => Array.isArray(r.au) ? r.au.join(", ") : (r.au || r.a || "");
  const words = (q) => norm(q).split(/\s+/).filter(Boolean);
  const HAY = new WeakMap();
  function hayOf(r, where) {
    let h = HAY.get(r); if (!h) HAY.set(r, h = {});
    if (h[where] == null) h[where] = norm(where === "title" ? r.t : where === "author" ? [authorsOf(r), r.a].join(" ") : where === "journal" ? r.j
      : [r.t, authorsOf(r), r.a, r.j, r.doi, r.pmid, r.yl, r.nt].filter(Boolean).join(" "));
    return h[where];
  }
  const matches = (r, q, where = "all") => { const h = hayOf(r, where); return words(q).every((w) => h.includes(w)); };
  // The authors a search matched, for showing who was found behind "et al."
  const matchedAuthors = (r, q) => { const ws = words(q).filter((w) => w.length > 1); return authorsOf(r).split(/,\s*/).filter((n) => ws.some((w) => norm(n).includes(w))); };
  window.GRP_SEARCH = { norm, authorsOf, words, hayOf, matches, matchedAuthors };
})();
