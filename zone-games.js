/* My Vault (Goldy, 2026-12-31: "where we'll host each user's Frames, Achievements, and collectibles"), opened at the top right of the NHL GoalieZone. No accounts yet, so everything stays on this device.
   Three rooms: Frames (Base is owned; Signal and Scope are locked; the last slot, Coming Soon, is for the frames Goldy picks to show next), Jerseys (your favorite team's is the first), and Games ("INSIDE the Vault"). Games and Badges are greyed out:
   Goldy (2026-12-31) wants Games greyed out and the Concentration Grid hidden for now, and will share the idea for Badges. To bring Games back, take it out of SOON.
   Concentration Grid (Goldy, 2026-12-30: something for goalies to do before the puck drops): 00 to 99 in a shuffled square, as many as you can tap in order in 60 seconds. The best score stays on this device. */
(() => {
  const root = document.getElementById("zone"), box = document.getElementById("znPlay"), mini = document.getElementById("znMini"), SECONDS = 60, two = (n) => String(n).padStart(2, "0");
  let next = 0, end = 0, tick = 0, best = 0; try { best = +localStorage.getItem("goaliezone-grid") || 0; } catch (e) { /* private windows start fresh */ }
  const q = (s) => box.querySelector(s), show = (s, v) => { q(s).textContent = v; };
  function deal() {
    clearInterval(tick); tick = 0; next = 0; end = 0; const n = Array.from({ length: 100 }, (_, i) => i); for (let i = 99; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [n[i], n[j]] = [n[j], n[i]]; }
    q(".b").innerHTML = n.map((x) => `<button type="button" data-n="${x}">${two(x)}</button>`).join(""); q(".nx small").textContent = "Find"; show(".nx b", "00"); show(".tm b", SECONDS); show(".bs b", best); show(".go", "Shuffle");
  }
  function over() {
    clearInterval(tick); tick = 0; end = -1; if (next > best) { best = next; try { localStorage.setItem("goaliezone-grid", best); } catch (e) { /* it still counts for this visit */ } }
    q(".nx small").textContent = "You found"; show(".nx b", next); show(".bs b", best); show(".go", "Play again");
  }
  function tap(b) {
    if (end < 0) return; if (+b.dataset.n !== next) { b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); return; }
    if (!end) { end = Date.now() + SECONDS * 1e3; tick = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1e3)); show(".tm b", s); if (!s) over(); }, 200); }
    b.classList.add("ok"); next++; if (next > 99) return over(); show(".nx b", two(next));
  }
  /* ---------- the three rooms ---------- */
  const me = () => window.ZONE_MINE, ROOMS = { frames: "Frames", jerseys: "Jerseys", games: "Games", badges: "Badges" }, SOON = ["games", "badges"]; let room = "frames", skin = 0;
  // a frame wears the favorite team's colors, or the ice blue; one that isn't out yet stays gray
  const paint = (cv, i, s) => { const m = me(), own = !i && m.metal(), pad = 60 * s + 2; ZONE_ARENA.frame(cv, (m.skins[i] || [i])[0], pad, 112 * s, cv.clientWidth - 2 * pad, cv.clientHeight - 170 * s, s, ...(own ? [own[0], own[0], own[1]] : [m.neutral, m.neutral])); };
  const DRAW = {
    frames(e) {
      const m = me(), n = m.skins.length, soon = skin === n, tag = (i) => (i ? "Locked" : "Currently Owned"), no = (i) => `<i>${i < n ? String(i + 1).padStart(2, "0") : "?"}</i>`;
      // frames on their way, far off and unnamed: plain outlines only, so nothing private shows before Goldy picks it
      const pipe = (k) => `<span class="pipe" aria-hidden="true">${"<s></s>".repeat(k)}</span>`;
      e.innerHTML = `<div class="fv"><div class="big${skin ? " soon" : ""}${soon && m.next.length ? " up" : ""}" data-k="${soon ? "" : m.skins[skin][0]}">${soon ? (m.next.length ? "" : pipe(6)) : '<canvas aria-hidden="true"></canvas>'}<p><b>${soon ? "Coming Soon" : m.skins[skin][1]}</b>${soon ? "" : `<small>${tag(skin)}</small>`}</p>${soon && m.next.length ? `<div class="wall">${m.next.map(([k, t]) => `<div data-k="${k}"><canvas aria-hidden="true"></canvas><b>${t}</b></div>`).join("")}</div>` : ""}</div><div class="row">${[...m.skins, ["", "Coming Soon"]].map(([k, t], i) => `<button type="button" data-f="${i}" data-k="${k}" class="${i ? "soon" : ""}" aria-pressed="${i === skin}" aria-label="${t}${i < n ? ", " + tag(i) : ""}">${k ? '<canvas aria-hidden="true"></canvas>' : pipe(3)}<b>${no(i)}${t}</b></button>`).join("")}</div></div>`;
      const phone = root.classList.contains("ph"); if (!soon) paint(e.querySelector(".big canvas"), skin, phone ? .3 : .62); e.querySelectorAll(".wall canvas").forEach((c, i) => paint(c, m.next[i][0], phone ? .12 : .22)); e.querySelectorAll(".row canvas").forEach((c, i) => paint(c, i, phone ? .12 : .17));
    },
    // your first jersey is your favorite team's: picking one here is the same choice as in Settings (zone.js answers data-club)
    jerseys(e) {
      const m = me(), t = m.team(); e.innerHTML = `<div class="jv">${m.clubs.map(([k, n]) => `<button type="button" data-club="${k === t ? "" : k}" aria-pressed="${k === t}" title="${n}" aria-label="${n}"><svg viewBox="0 0 60 47" aria-hidden="true">${GRP_JERSEY.art(m.kit(k))}</svg><b>${k}</b></button>`).join("")}</div><p class="sub">${t ? "Your first jersey. More are coming soon." : "Pick your team to claim your first jersey. More are coming soon."}</p>`;
    },
    games(e) { e.innerHTML = `<div class="cg"><div class="b"></div><div class="s"><h3>Concentration Grid</h3><div class="nx"><small></small><b></b></div><div class="tm"><small>Seconds</small><b></b></div><div class="bs"><small>Your best</small><b></b></div><button type="button" class="go"></button></div></div>`; deal(); },
  };
  // the piece on show turns a little toward the pointer, like something held up to the light
  if (matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) box.addEventListener("pointermove", (e) => {
    const b = q(".fv .big"); if (!b) return; const r = q(".fv").getBoundingClientRect(), f = (v) => Math.max(-.5, Math.min(.5, v));
    b.style.setProperty("--ry", f((e.clientX - r.left) / r.width - .5) * 9 + "deg"); b.style.setProperty("--rx", f((e.clientY - r.top) / r.height - .5) * -7 + "deg");
  });
  const enter = (r) => { clearInterval(tick); tick = 0; room = r; box.innerHTML = `<div class="pl-t"><h2>My Vault</h2><div role="group" aria-label="My Vault">${Object.entries(ROOMS).map(([k, t]) => SOON.includes(k) ? `<button type="button" disabled title="Coming soon" aria-label="${t}, coming soon">${t}</button>` : `<button type="button" data-room="${k}" aria-pressed="${k === r}">${t}</button>`).join("")}</div></div><div class="rm" data-r="${r}"></div>`; DRAW[r](q(".rm")); };
  const redraw = () => { if (!box.hidden && room !== "games") DRAW[room](q(".rm")); };
  function open(go) {
    clearInterval(tick); tick = 0; if (go) document.getElementById("znAll").click();
    box.hidden = !go; root.toggleAttribute("data-play", go); mini.setAttribute("aria-pressed", go); if (go) { enter(room); box.scrollIntoView({ block: "nearest" }); }
  }
  root.addEventListener("tool", () => { if (!box.hidden) open(false); });   // Depth Charts or the Season Oracle opened (zone-tools.js)
  root.addEventListener("mine", redraw); let wait = 0; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(redraw, 150); });
  // tapping counts on the way down, so a fast hand never loses one; the keyboard still works through click
  box.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-n]"); if (b && e.button === 0) tap(b); });
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; if (b.dataset.n) { if (!e.detail) tap(b); } else if (b.classList.contains("go")) deal();
    else if (b.dataset.room) { enter(b.dataset.room); q(`[data-room=${room}]`).focus(); } else if (b.dataset.f) { skin = +b.dataset.f; redraw(); q(`[data-f="${skin}"]`).focus(); }
  });
  root.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || box.contains(b) || !e.isTrusted) return; if (b === mini) open(box.hidden); else if (!box.hidden && (b.dataset.cam || b.dataset.g || b.dataset.p || b.dataset.s || b.id === "znTV" || b.id === "znReplay" || b.id === "znCal")) open(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) open(false); });
})();
