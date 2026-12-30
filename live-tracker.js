/* NHL Goalie Zone (#lvSec on goalies.html; Goldy, 2026-12-30): every goalie in net tonight on one framed board, or as jerseys, and one goalie up close.
   Reads the NHL's live feed through our own relay (live-relay/worker.js on Cloudflare), with live-read.js for the shots and expected goals.
   If the feed is down the relay's backup (PuckAPI) still gives saves and goals against. The frame is grp-frame.js; SKIN names the one it wears. */
(async function () {
  const RELAY = window.LIVE_RELAY || "https://live-goalie-zone.goalieresearch.workers.dev", SKIN = "levels", sec = document.getElementById("lvSec"); if (!sec || !RELAY) return;
  const q = (s) => sec.querySelector(s), h = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), M = GRP_SKIN.metal, SCALE = (window.IMPACT || {}).scale || 1;
  const read = async (p) => { const r = await fetch(RELAY + p, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const [model] = await Promise.all([fetch("data/impact/impact-model.json").then((r) => r.json()).then((m) => m.xg), window.GRP_ART || new Promise((r) => addEventListener("grp-art", r, { once: true }))]);
  const { TEAMS, art, jersey } = window.GRP_ART, col = (c) => M[c] || M.UFA, small = (g) => `<svg class="tm-jy" viewBox="0 0 60 46" aria-hidden="true">${art(TEAMS[g.team], g.no)}</svg>`;

  let games = [], day = "", view = "board", one = null, when = 0, fails = 0, spare = false, timer = 0, busy = false;
  const seen = new Map(), read1 = new Map();   // seen: shots on the board per goalie; read1: each game's last read
  const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  const line = (g, s) => { const ga = sum(s, (x) => x.goal), xs = s.filter((x) => x.x != null), x = sum(xs, (z) => z.xg), up = x - sum(xs, (z) => z.goal); let run = 0; for (let i = s.length; i-- && !s[i].goal;) run++;
    return { ...g, s, sa: s.length, ga, sv: s.length - ga, x, up: xs.length ? up : null, run }; };
  const pct = (g) => (g.sa ? (g.sv / g.sa).toFixed(3).replace(/^0/, "") : "–"), sg = (v) => (v == null ? "–" : (v >= .05 ? "+" : v <= -.05 ? "−" : "") + Math.abs(v).toFixed(1)), tone = (v) => (v == null ? "" : v >= .05 ? "pos" : v <= -.05 ? "neg" : "");
  const ON = (g) => g.state === "LIVE" || g.state === "CRIT", DONE = (g) => g.state === "FINAL" || g.state === "OFF";
  const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const status = (g) => DONE(g) ? `Final${g.last === "OT" ? ", OT" : g.last === "SO" ? ", SO" : ""}` : !ON(g) ? clock(g.start) : g.type === "SO" ? "Shootout" : `${g.break ? "End of " : ""}${g.type === "OT" ? "OT" : ["", "1st", "2nd", "3rd"][g.period] || "OT"}${g.break || !g.clock ? "" : ` ${g.clock.replace(/^0/, "")}`}`;

  /* ---------- reading ---------- */
  async function poll() {
    if (busy) return; busy = true; clearTimeout(timer);
    try {
      const j = await read("/score");
      day = j.currentDate; games = (j.games || []).filter((g) => g.gameType !== 1 && TEAMS[g.awayTeam.abbrev] && TEAMS[g.homeTeam.abbrev]).map((g) => ({ id: g.id, state: g.gameState, start: g.startTimeUTC, away: g.awayTeam.abbrev, home: g.homeTeam.abbrev, as: g.awayTeam.score, hs: g.homeTeam.score, shots: (g.awayTeam.sog || 0) + (g.homeTeam.sog || 0),
        period: g.period, type: (g.periodDescriptor || {}).periodType, clock: (g.clock || {}).timeRemaining, break: (g.clock || {}).inIntermission, last: (g.gameOutcome || {}).lastPeriodType }));
      for (const id of [...read1.keys()]) if (!games.some((g) => g.id === id)) read1.delete(id);
      // a game is read again only when its shots, score or state have moved, or its plays are behind its shot count
      await Promise.all(games.filter((g) => ON(g) || DONE(g)).map(async (g) => {
        const sig = [g.state, g.shots, g.as, g.hs, g.period].join(), was = read1.get(g.id);
        if (was && was.sig === sig && (was.shots.length >= g.shots || ++was.tries > 4)) return;
        const r = LIVE_READ.game(await read(`/game/${g.id}`)); r.shots.forEach((s) => { if (s.x != null) s.xg = LIVE_READ.xg(s, model) * SCALE; });
        read1.set(g.id, { ...r, sig, tries: was && was.sig === sig ? was.tries : 0 });
      }));
      fails = 0; spare = false; when = Date.now();
    } catch (e) { fails++; if (fails > 1 && games.length) await second(); }
    busy = false; draw(); next();
  }
  // the backup: saves and goals against only
  async function second() {
    try {
      const on = games.filter((g) => !DONE(g) && Date.parse(g.start) < Date.now()).map((g) => g.id);
      for (let i = 0; i < on.length; i += 7) for (const b of (await read(`/backup/${on.slice(i, i + 7).join()}`)).games) {
        const g = games.find((x) => x.id === b.id); if (!g) continue;
        g.state = b.state; g.as = b.away[1]; g.hs = b.home[1]; if (b.period) g.period = b.period; g.clock = "";
        const r = read1.get(g.id) || { goalies: {}, shots: [], sig: "" }; r.sig = ""; r.spare = b.goalies; read1.set(g.id, r);
      }
      spare = true; when = Date.now();
    } catch (e) { /* keep what is on the board; the next read tries again */ }
  }
  function next() {
    clearTimeout(timer); if (document.hidden || !sec.classList.contains("on")) return;
    const soon = games.some((g) => !DONE(g) && Date.parse(g.start) - Date.now() < 6e5);
    timer = setTimeout(poll, Math.min(12e4, (games.some(ON) ? 15e3 : soon ? 3e4 : 3e5) * (fails ? 2 : 1)));
  }

  /* ---------- the goalies ---------- */
  function goalies(g) {
    const r = read1.get(g.id); if (!r) return [];
    if (spare && r.spare) return r.spare.map((b) => ({ id: b.id, name: b.name, team: b.team, no: (r.goalies[b.id] || {}).no || "", s: [], sa: b.saves + b.ga, ga: b.ga, sv: b.saves, x: null, up: null, run: null, game: g }));
    const by = new Map(); r.shots.forEach((s) => { if (!by.has(s.g)) by.set(s.g, []); by.get(s.g).push(s); });
    return [...by].map(([id, s]) => ({ ...line(r.goalies[id] || { id, name: "", no: "", team: s[0].home ? g.home : g.away }, s), game: g })).sort((a, b) => (a.team === g.home) - (b.team === g.home));
  }
  const ticks = (s, H, end) => s.map((x) => { const v = x.xg == null ? .02 : x.xg, y = Math.max(3, Math.min(1, v / .4) * (H - 3)); return `<path d="M${(x.s / end) * 600} ${H - 1}V${H - 1 - y}" stroke="var(${x.goal ? "--lv-goal" : "--lv-save"})" stroke-width="${x.goal ? 4 : 2.4}" vector-effect="non-scaling-stroke"/>`; }).join("");
  const strip = (g, H, cls) => { const end = Math.max(3600, ...g.s.map((x) => x.s + 60)); return `<svg class="${cls}" viewBox="0 0 600 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${H - 1}H600${H > 40 ? [1200, 2400, 3600].filter((p) => p < end).map((p) => `M${(p / end) * 600} 0V${H}`).join("") : ""}" stroke="#4a5a60" vector-effect="non-scaling-stroke"/>${ticks(g.s, H, end)}</svg>`; };
  const last = (n) => { const p = n.split(" "); return `<span class="fn">${h(p[0])} </span>${h(p.slice(1).join(" "))}`; };
  const row = (g, lead) => `<button type="button" class="lv-r lv-g${lead ? " lead" : ""}" data-k="${g.id}" style="--c:${col(g.team)[0]}"><span class="cb">${g.team}</span>${small(g)}<span class="nm">${last(g.name)}</span><span class="sv">${g.sv}</span><span>${g.ga}</span><span class="pc">${pct(g)}</span><span class="up ${tone(g.up)}">${sg(g.up)}</span>${strip(g, 30, "p")}</button>`;
  const head = (g) => `<div class="lv-m" data-k="m${g.id}"><b>${ON(g) || DONE(g) ? `${g.away} ${g.as ?? 0}, ${g.home} ${g.hs ?? 0}` : `${g.away} at ${g.home}`}</b><span${ON(g) ? ' class="on"' : ""}>${status(g)}</span></div>`;
  const hang = (g) => `<button type="button" class="lv-h" data-k="${g.id}">${jersey(TEAMS[g.team], g.no, g.name)}<span class="ln"><b>${g.sv}</b> <small>saves</small> <span class="${tone(g.up)}">${sg(g.up)}</span></span></button>`;

  // Only what changed is redrawn; a goalie with one or two more shots than before flashes
  function fill(box, parts) {
    const old = new Map([...box.children].map((e) => [e.dataset.k, e])); let lamp = false;
    parts.forEach(([k, html, g], i) => {
      let e = old.get(String(k)); old.delete(String(k));
      if (!e || e.lvHtml !== html) {
        const t = document.createElement("template"); t.innerHTML = html; const n = t.content.firstChild, focus = e && e === document.activeElement; n.lvHtml = html;
        const was = seen.get(k), more = g && was && g.sa > was.sa && g.sa - was.sa < 4;
        if (more) { const bad = g.ga > was.ga; n.classList.add(bad ? "goal" : "save"); lamp = lamp || bad; }
        if (e) e.replaceWith(n); e = n; if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null); if (focus) e.focus();
      } else if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
    });
    old.forEach((e) => e.remove()); return lamp;
  }
  function draw() {
    const all = games.map((g) => [g, goalies(g)]), G = all.flatMap(([, l]) => l), best = G.filter((g) => g.up != null).sort((a, b) => b.up - a.up)[0], live = games.some(ON), ahead = games.filter((g) => !ON(g) && !DONE(g));
    const me = one && G.find((g) => g.id === one); let lamp = false;
    q("#lvState").innerHTML = !when ? (fails ? "The scores aren't loading. Trying again shortly." : "Getting tonight's games") : !games.length ? "No NHL games today" : `${live ? '<b class="on">Live</b> ' : ""}${h(new Date(day + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }))}${live ? `, updated ${clock(when)}` : ""}`;
    q("#lvLead").innerHTML = spare ? "Goals Saved Above Expected is catching up" : best ? `Leading: <b>${h(best.name)} ${sg(best.up)}</b>` : "";
    q("#lvAll").hidden = !me; q("#lvBoard").hidden = !!me || view !== "board"; q("#lvRack").hidden = !!me || view !== "rack"; q("#lvOne").hidden = !me; q("#lvNext").hidden = !!me || view !== "rack" || !ahead.length;
    sec.querySelectorAll("#lvView button").forEach((b) => b.setAttribute("aria-pressed", !me && b.dataset.v === view));
    if (me) { const w = seen.get(me.id); lamp = !!w && me.ga > w.ga; solo(me, !!w && me.sa > w.sa); }
    else if (view === "board") lamp = fill(q("#lvRows"), all.flatMap(([g, l]) => [[`m${g.id}`, head(g)], ...l.map((x) => [x.id, row(x, best && x.id === best.id), x])]));
    else { lamp = fill(q("#lvRack"), G.map((x) => [x.id, hang(x), x])); q("#lvNext").textContent = "Still to come: " + ahead.map((g) => `${g.away} at ${g.home}, ${clock(g.start)}`).join("; "); }
    G.forEach((g) => seen.set(g.id, { sa: g.sa, ga: g.ga }));
    const p = q("#lvPanel"); if (lamp) { p.classList.remove("lamp"); void p.offsetWidth; p.classList.add("lamp"); }
    // The frame is fed by the night: every goalie's saves, or this goalie's shots three minutes at a time. It wears the club of the goalie shown, or of the night's leader
    let series = G.map((g) => ({ s: g.sv, sv: g.sa ? g.sv / g.sa : 0 }));
    if (me) { const end = Math.max(180, ...me.s.map((x) => x.s)); series = Array.from({ length: Math.ceil(end / 180) + 1 }, (_, i) => { const w = me.s.filter((x) => x.s > i * 180 - 180 && x.s <= i * 180); return { s: 8 * sum(w, (x) => .35 + (x.xg || 0) * 4), sv: w.length ? 1 - sum(w, (x) => x.goal) / w.length : .9 }; }); }
    if (new Set(series.map((x) => x.s)).size < 2) series = [];
    const [color, color2] = col((me || best || {}).team); p.style.setProperty("--k", color); frame.set({ color: hex(color), color2: hex(color2), series, slots: Math.max(series.length, 20) });
  }
  const hex = (c) => (c.length < 5 ? "#" + [...c.slice(1)].map((x) => x + x).join("") : c);

  /* ---------- one goalie: the attacking end at real NHL size, in feet: 85 wide, corners 28, goal line 11 out, blue line 64 from the goal line ---------- */
  const RINK = `<defs><clipPath id="lvIce"><path d="M0 0H85V47A28 28 0 0 1 57 75H28A28 28 0 0 1 0 47Z"/></clipPath></defs><g clip-path="url(#lvIce)" fill="none"><path d="M0 0H85V75H0Z" fill="#1a282d"/><path d="M0 .5H85" stroke="#4d86d8"/><path d="M0 64H85" stroke="#d2564f" stroke-width=".3"/>
    <g stroke="#d2564f" stroke-width=".25" opacity=".75">${[20.5, 64.5].map((x) => `<circle cx="${x}" cy="44" r="15"/><circle cx="${x}" cy="44" r="1" fill="#d2564f"/>${[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => `<path d="M${x + a * 2} ${44 + b * 4.75}V${44 + b * .75}H${x + a * 5}M${x + a * 14.8} ${44 + b * 2.8}H${x + a * 16.9}"/>`).join("")}`).join("")}<path d="M31.5 64 28.5 75M53.5 64 56.5 75"/></g>
    <path d="M38.5 64V59.5A6 6 0 0 1 46.5 59.5V64Z" fill="#5aa9e644" stroke="#d2564f" stroke-width=".25"/><path d="M39.5 64V66A1.6 1.6 0 0 0 41 67.3H44A1.6 1.6 0 0 0 45.5 66V64Z" fill="#ffffff22" stroke="#ff6d63" stroke-width=".45"/></g><path d="M0 0V47A28 28 0 0 0 28 75H57A28 28 0 0 0 85 47V0" fill="none" stroke="#8ea0a6" stroke-width=".5"/>`;
  function solo(g, fresh) {
    const o = g.team === g.game.home ? g.game.away : g.game.home, s = g.s.filter((x) => x.x != null);
    const dots = s.map((x, i) => { const X = x.y + 42.5, Y = Math.max(1.4, x.x - 25), l = i === s.length - 1, c = `var(${x.goal ? "--lv-goal" : "--lv-save"})`; return `${l ? `<path d="M${X} ${Y}L42.5 64" stroke="${c}" stroke-width=".3" stroke-dasharray="1 1"/>` : ""}<circle cx="${X}" cy="${Y}" r="${.75 + Math.min(1.7, x.xg * 5)}" fill="${c}" fill-opacity="${l ? 1 : x.goal ? .95 : .5}" stroke="${c}" stroke-width="${l ? .5 : 0}"${l && fresh ? ' class="hit"' : ""}/>`; }).join("");
    const st = [["hero", sg(g.up), "Goals Saved Above Expected", tone(g.up)], ["", g.sv, "Saves"], ["", g.ga, "Goals Against"], ["", pct(g), "Save Percentage"], ["", g.x == null ? "–" : g.x.toFixed(1), "Expected Goals Against"], ["", g.run ?? "–", "Saves in a row"], ["", s.length ? s.filter((x) => x.xg >= .15).length : "–", "High Quality shots"]];
    q("#lvOne").innerHTML = `<div><svg class="lv-rink" viewBox="0 0 85 75" role="img" aria-label="Where ${h(g.name)}'s shots came from">${RINK}${dots}</svg><p class="lv-key"><i style="background:var(--lv-save)"></i>Save<i style="background:var(--lv-goal)"></i>Goal<span>Bigger dot, harder chance</span></p></div>
      <div><div class="lv-who">${jersey(TEAMS[g.team], g.no, g.name)}<div><h3>${h(g.name)}</h3><p>${h(TEAMS[g.team].name)} against ${h(TEAMS[o].name)}</p><p>${g.game.away} ${g.game.as}, ${g.game.home} ${g.game.hs}, ${status(g.game)}</p>${byId.has(g.id) ? `<button type="button" id="lvSeason">Season stats</button>` : ""}</div></div>
      <dl class="lv-st">${st.map(([c, v, l, t]) => `<div class="${c}"><dt>${l}</dt><dd class="${t || ""}">${v}</dd></div>`).join("")}</dl>${strip(g, 90, "lv-pulse")}</div>`;
  }

  const frame = GRP_FRAME(q("#lvPanel"), { skin: SKIN, series: [] });
  sec.addEventListener("click", (e) => {
    const k = e.target.closest("[data-k]"), v = e.target.closest("#lvView button");
    if (e.target.closest("#lvSeason")) return openGoalie(one);
    if (e.target.closest("#lvAll")) one = null; else if (v) { one = null; view = v.dataset.v; } else if (k && k.matches("button")) one = +k.dataset.k; else return;
    draw(); if (k || !one) q("#lvPanel").scrollIntoView({ block: "nearest" });
    if (k) q("#lvAll").focus({ preventScroll: true });
  });
  const wake = () => { if (!document.hidden && sec.classList.contains("on")) { if (Date.now() - when > 1e4) poll(); else next(); } else clearTimeout(timer); };
  document.addEventListener("visibilitychange", wake); new MutationObserver(wake).observe(sec, { attributes: true, attributeFilter: ["class"] });
  draw(); wake();
})();
