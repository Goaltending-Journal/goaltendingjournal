/* Goalie Talk on the NHL Goalie Zone (Goldy, 2026-12-30): recent public Bluesky posts about goalies from the writers and analysts listed here, read by the
   visitor's own browser from Bluesky's open API (no key). Add or remove a voice in WHO. Left out: replies, reposts, betting, anything Bluesky has labelled,
   and authors who ask not to be shown to people who aren't signed in. */
(() => {
  const WHO = ["jessegranger.bsky.social", "goaliepost.bsky.social", "heroorgoat.com", "creasegiants.bsky.social", "pucknightly.com", "puckql.com", "hockey-reference.com", "evolving-hockey.com", "naturalstattrick.com",
    "dailyfaceoff.bsky.social", "thehockeywriters.bsky.social", "stephenburtch.bsky.social", "mnorman87.bsky.social", "devindinardo.bsky.social", "alisonl.bsky.social", "marklazerus.bsky.social", "russohockey.bsky.social", "mirtle.bsky.social", "arponbasu.bsky.social", "matthewfairburn.bsky.social", "puckmyers.bsky.social", "quadrelli.bsky.social"], ALL = ["heroorgoat.com"];   // ALL: every post is about goalies
  const API = "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?filter=posts_no_replies&limit=30&actor=", DAYS = 14, MOST = 18;
  const ABOUT = /\b(goalies?|goaltend\w*|goaltenders?|netminders?|puckstoppers?|shutouts?|save percentage|gsax|goals saved above|between the pipes)\b/i, NOT = /\b(bets?|betting|odds|parlay|props?|sportsbook|promo code|soccer|premier league|lacrosse|fuck\w*|shit\w*)\b/i;
  const box = document.getElementById("lvFeed"), sec = document.getElementById("lvSec"); if (!box || !sec) return;
  const h = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), rail = box.querySelector("div"), calm = matchMedia("(prefers-reduced-motion:reduce)");
  const names = new Set(DATA.goalies.filter((g) => g.name.split(" ").length > 1 && g.name.length > 8).map((g) => g.name.toLowerCase()));
  const ours = (t) => ABOUT.test(t) || [...names].some((n) => t.toLowerCase().includes(n));
  const ago = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };
  let at = 0, still = false, x = 0;
  async function load() {
    if (Date.now() - at < 6e5) return; at = Date.now();
    const got = (await Promise.all(WHO.map((w) => fetch(API + w, { signal: AbortSignal.timeout(12000) }).then((r) => (r.ok ? r.json() : {})).then((j) => j.feed || []).catch(() => [])))).flat();
    const seen = new Set(), list = got.filter((f) => !f.reason && f.post && f.post.record && f.post.author).map((f) => ({ p: f.post, a: f.post.author, t: Date.parse(f.post.record.createdAt), s: String(f.post.record.text || "").trim() }))
      .filter(({ p, a, t, s }) => t > Date.now() - DAYS * 864e5 && t < Date.now() + 6e5 && s.length > 30 && !(p.labels || []).length && !(a.labels || []).length && (ALL.includes(a.handle) || ours(s)) && !NOT.test(s) && !seen.has(p.uri) && seen.add(p.uri))
      .sort((a, b) => b.t - a.t);
    const by = {}, keep = list.filter(({ a }) => (by[a.did] = (by[a.did] || 0) + 1) <= 4).slice(0, MOST);
    box.hidden = keep.length < 3; if (box.hidden) return;
    rail.innerHTML = keep.map(({ p, a, t, s }) => `<a href="https://bsky.app/profile/${encodeURIComponent(a.did)}/post/${encodeURIComponent(p.uri.split("/").pop())}" target="_blank" rel="noopener"><b>${h(a.displayName || a.handle)}</b><small>${ago(t)}</small><span>${h(s)}</span></a>`).join(""); x = rail.scrollLeft = 0;
  }
  // It drifts by itself, and stops for a hand on it
  ["pointerenter", "focusin", "touchstart"].forEach((e) => rail.addEventListener(e, () => (still = true), { passive: true })); ["pointerleave", "focusout"].forEach((e) => rail.addEventListener(e, () => { still = false; x = rail.scrollLeft; }));
  let way = 1; const drift = () => { if (!calm.matches && !still && !document.hidden && rail.offsetParent) { x += .45 * way; rail.scrollLeft = x; const end = rail.scrollWidth - rail.clientWidth; if (x >= end) way = -1; else if (x <= 0) way = 1; } requestAnimationFrame(drift); };
  const wake = () => { if (sec.classList.contains("on") && !document.hidden) load(); };
  new MutationObserver(wake).observe(sec, { attributes: true, attributeFilter: ["class"] }); document.addEventListener("visibilitychange", wake); setInterval(wake, 6e5); wake(); if (!calm.matches) requestAnimationFrame(drift);
})();
