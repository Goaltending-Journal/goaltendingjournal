/* Daily Moves on NHL Depth Charts (Goldy, 2026-12-28: "1 on top and 2 underneath"). On top, Elevator Shafts: a shaft per club, the NHL
   at the top and the AHL at the bottom, and each goalie's sweater riding between them on the chosen day. Underneath, the Broadcast Board:
   the latest moves up to that day on steel flaps. One date control runs both. Data: goalie-wire-data.js (build_goalie_wire.py, daily job).
   Only goalies who have moved since the season began are here. The wire says who moved, not where everyone started, so a goalie's
   first floor is read back from the first move: a recall means the goalie began in the AHL.
   GRP_WIRE(stage, opts) returns { open, stop }; nhl-teams-panel.js opens it from the Daily Moves tile. */
window.GRP_WIRE = (stage, { teams, body, art, number, farm, open: profile }) => {
  const W = window.GOALIE_WIRE, METAL = GRP_SKIN.metal, DAY = 864e5, ms = (d) => Date.parse(d + "T00:00:00Z"), h = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const S0 = ms((window.GOAL_MAP && GOAL_MAP.from) || "2026-09-28"), END = Math.round((ms(W.asOf) - S0) / DAY), at = (d) => Math.round((ms(d) - S0) / DAY);
  const label = (n) => new Date(S0 + n * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const ahl = (id, name) => (W.ahl || {})[id || name] || ["", ""];   // this season's AHL record and save %, always as of today

  // Goalies: the floor and club on any day
  const by = new Map();
  W.moves.forEach(([d, club, kind, name, id, other, game]) => { const k = id || name; if (!by.has(k)) by.set(k, { id, name, ev: [] }); by.get(k).ev.push({ d: at(d), club, kind, other, game }); });
  const G = [], BOARD = [];
  by.forEach((g) => {
    const first = g.ev.find((e) => e.kind === "up" || e.kind === "down"); if (!first) return;
    let up = first.kind === "down" && g.ev[0].kind !== "sign", club = g.ev[0].kind === "trade" && METAL[g.ev[0].other] ? g.ev[0].other : g.ev[0].club;
    g.path = [{ d: -Infinity, up, club }];
    g.ev.forEach((e) => {
      const to = e.kind === "up" || e.kind === "claim" ? true : e.kind === "down" ? false : up, real = to !== up || e.club !== club;
      up = to; club = e.club; if (real) g.path.push({ d: e.d, up, club, move: true });
    });
    const now = g.path.filter((p) => p.d < 0).pop(), later = g.path.filter((p) => p.d >= 0);
    if (!later.length) return;   // camp cuts who haven't moved since
    g.path = [{ ...now, d: -Infinity, move: false }, ...later];
    G.push(g);
  });
  W.moves.forEach(([d, club, kind, name, id, other, game], i) => { if (at(d) >= 0) BOARD.push({ d: at(d), club, kind, name, id, other, game, key: i }); });
  const where = (g, d) => { let p = g.path[0]; for (const q of g.path) { if (q.d > d) break; p = q; } return p; };
  const SAY = { up: (o) => (o ? `From ${o}` : "Called up"), down: (o) => (o ? `To ${o}` : "Sent down"), claim: (o) => (o ? `Off waivers from ${o}` : "Off waivers"), trade: (o) => (o ? `Trade with ${o}` : "Trade"), sign: () => "Signed" };
  const DID = { up: "called up", down: "sent down", claim: "claimed", trade: "traded", sign: "signed" };

  const used = [...new Set(G.flatMap((g) => g.path.map((p) => p.club)))].sort();
  let cur = END, raf = 0, per = 0, flaps = "";
  const $ = (s) => stage.querySelector(s);

  // Shafts, in two banks on a wide screen and more on a phone, so a sweater is as big here as beside the names in a club's depth chart
  const CW = 43, TOP = 34, H = 216;
  function sweater(g, i, club) {
    const low = farm(club, g.name) || { ...teams[club], n: "" };   // on the AHL floor a goalie wears the affiliate's sweater, blank until we know the number
    return `<g class="gw-j" data-g="${i}" data-c="${club}" role="button" aria-label="${h(g.name)}"><g transform="translate(-20.4 -16) scale(.68)"><g class="hi">${art(teams[club], number(g.id))}</g><g class="lo">${art(low, low.n)}</g></g></g>`;
  }
  function shafts() {
    const n = stage.clientWidth < 620 ? 8 : stage.clientWidth < 900 ? 13 : Math.ceil(used.length / 2); if (n === per) return; per = n;
    const banks = []; for (let i = 0; i < used.length; i += n) banks.push(used.slice(i, i + n));
    $("#gwLift").innerHTML = banks.map((b) => { const L = 44, w = L + Math.max(n, b.length) * CW, x = (j) => L + j * CW;
      return `<svg viewBox="0 0 ${w} ${H + 24}" role="group" aria-label="${b.join(", ")}"><text class="fl" x="0" y="${TOP + 5}">NHL</text><text class="fl" x="0" y="${H - 14}">AHL</text>
        ${b.map((c, j) => { const m = METAL[c][0]; return `<rect x="${x(j) + 1.5}" y="4" width="${CW - 3}" height="${H - 4}" fill="${m}" opacity=".1"/><path d="M${x(j) + 1.5} 4h${CW - 3}M${x(j) + 1.5} ${H}h${CW - 3}" stroke="${m}" stroke-width="2"/><a class="cl" data-club="${c}" tabindex="0" role="button" aria-label="Open ${h(teams[c].name)}"><rect x="${x(j)}" y="${H + 1}" width="${CW}" height="23" fill="transparent"/><text x="${x(j) + CW / 2}" y="${H + 18}" text-anchor="middle">${c}</text></a>`; }).join("")}
        <path class="md" d="M${L} ${H / 2 + 2}H${L + b.length * CW}"/>${G.map((g, i) => [...new Set(g.path.map((p) => p.club))].filter((c) => b.includes(c)).map((c) => `<g class="gw-x" style="transform:translateX(${x(b.indexOf(c)) + CW / 2}px)">${sweater(g, i, c)}</g>`).join("")).join("")}</svg>`; }).join("");
    ride(Math.floor(cur));
  }
  function ride(d) {
    const n = {};
    stage.querySelectorAll(".gw-j").forEach((el) => {
      const p = where(G[+el.dataset.g], d), on = p.club === el.dataset.c; el.classList.toggle("off", !on); el.tabIndex = on ? 0 : -1;
      if (!on) return;
      const k = p.club + p.up, j = n[k] = (n[k] ?? -1) + 1, step = 34;
      el.style.transform = `translateY(${p.up ? TOP - 8 + j * step : H - 20 - j * step}px)`; el.classList.toggle("down", !p.up); el.classList.toggle("hot", !!p.move && d - p.d <= 3);
    });
  }
  function board(d) {
    const l = BOARD.filter((m) => m.d <= d).slice(-8).reverse(), key = l.map((m) => m.key).join(); if (key === flaps) return;
    const old = new Set(flaps.split(",")); flaps = key;
    $("#gwBoard").innerHTML = `<div class="gw-r gw-h"><span>Date</span><span>Club</span><span></span><span>Goalie</span><span class="mv">Move</span><span class="rc">AHL record</span><span class="sv">AHL Save %</span></div>`
      + l.map((m, i) => { const [rec, sv] = ahl(m.id, m.name), a = { up: "↑", down: "↓" }[m.kind] || "→";
        return `<div class="gw-r${old.has(String(m.key)) || !old.size ? "" : " in"}" style="--c:${METAL[m.club][0]};--i:${i}"><span>${label(m.d)}</span><b>${m.club}</b><i class="${m.kind}" aria-hidden="true">${a}</i><button type="button" data-n="${m.key}">${h(m.name)}</button><span class="mv">${h(m.game ? (m.kind === "up" ? "In net in the NHL" : `In net for ${m.other}`) : SAY[m.kind](m.other))}</span><span class="rc">${rec}</span><span class="sv">${sv}</span></div>`; }).join("");
  }
  function set(d) { cur = d; const n = Math.floor(d), r = $("#gwDay"); r.value = n; r.setAttribute("aria-valuetext", label(n)); $("#gwDate").textContent = label(n); ride(n); board(n); }
  function stop() { cancelAnimationFrame(raf); raf = 0; const b = $("#gwPlay"); if (b) b.textContent = "Play"; }
  function play() {
    if (cur >= END) set(0);
    $("#gwPlay").textContent = "Pause"; let last = performance.now();
    const step = (t) => { const d = Math.min(END, cur + Math.min(100, t - last) / 1000 * (still ? 3 : 5)); last = t; set(d); if (d < END) raf = requestAnimationFrame(step); else stop(); };
    raf = requestAnimationFrame(step);
  }
  const REST = "Point at a sweater to see who it is";
  function who(el) { const g = el && G[+el.dataset.g]; if (!g) { $("#gwWho").textContent = REST; return; }
    const d = Math.floor(cur), e = g.ev.filter((x) => x.d <= d && x.d >= 0).pop(), [rec, sv] = ahl(g.id, g.name);
    $("#gwWho").innerHTML = `<b>${h(g.name)}</b> ${[e && `${e.game ? (e.kind === "up" ? "back in the NHL" : "back in the AHL") : DID[e.kind]} ${label(e.d)}`, rec && `${rec} in the AHL`, sv && `${sv} Save %`].filter(Boolean).join(", ")}`; }

  function open() {
    per = 0; flaps = ""; stage.style.cssText = "--p:#6b5326;--s:#C9A45C";
    stage.innerHTML = `<div class="tm-head"><div><small>NHL and AHL</small><h3>Daily Moves</h3></div></div>
      <div class="gw"><div class="gw-ctl"><button type="button" id="gwPlay">Play</button><input type="range" id="gwDay" min="0" max="${END}" step="1" aria-label="Date"><b id="gwDate"></b></div>
      <div id="gwLift"></div><p id="gwWho" aria-live="polite">${REST}</p></div><div class="gw-b" id="gwBoard"></div>`;
    set(END); shafts();
  }
  const mine = () => !!$("#gwLift");
  stage.addEventListener("click", (e) => { if (!mine()) return;
    if (e.target.closest("#gwPlay")) { raf ? stop() : play(); return; }
    const c = e.target.closest("[data-club]"); if (c) { document.querySelector(`#tmGrid [data-c="${c.dataset.club}"]`).click(); return; }
    const j = e.target.closest(".gw-j"); if (j) { const g = G[+j.dataset.g]; stop(); profile(g.id, g.name, j.dataset.c); return; }
    const n = e.target.closest("[data-n]"); if (n) { const m = W.moves[+n.dataset.n]; stop(); profile(m[4], m[3], m[1]); } });
  stage.addEventListener("keydown", (e) => { const t = mine() && (e.key === "Enter" || e.key === " ") && e.target.closest(".gw-j,[data-club]"); if (t) { e.preventDefault(); t.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
  stage.addEventListener("input", (e) => { if (e.target.id === "gwDay") { stop(); set(+e.target.value); } });
  ["pointerover", "focusin"].forEach((t) => stage.addEventListener(t, (e) => { if (mine()) { const j = e.target.closest(".gw-j"); if (j) who(j); else if (e.target.closest("#gwLift")) who(null); } }));
  new ResizeObserver(() => { if (mine() && stage.clientWidth) shafts(); }).observe(stage);
  return { open, stop, say: (k, o) => SAY[k](o) };
};
