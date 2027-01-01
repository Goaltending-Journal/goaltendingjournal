/* The goalie sidebar on goalies.html (Goldy, 2026-12-24: "that popup sidebar is excellent, let's enhance that"). Clicking a goalie's
   name anywhere on the page opens it. Three tabs:
     Season: workload and who gets the start, rank beads against every goalie with 150+ shots, a game log, a goals-saved race, rest days and game situations
     Shots:  the goalie's own scoring map, save % by shot type and strength, and who has scored on them most
     Career: bio, contract, this season's games by league, and every season in every league
   Goalies without NHL games (NHL Depth Charts prospects) get the Career side alone.
   Data: goalies-data.js, goal-map-data.js, impact-data.js, goalie-moves-data.js, goalie-careers-data.js (NHL feeds), oracle-hud-data.js (Natural Stat Trick),
   nhl-teams-data.js. Reuses the page's $, esc, byId, TEAMS, fmtSv, fmtGaa, showTip and goalies-advanced.js's gmMap. */

// Flags: flag-icons (MIT, see flags/LICENSE.txt). The feed uses three-letter codes; a few sources use the Olympic ones.
const NATIONS = { CAN: ["ca", "Canada"], USA: ["us", "United States"], SWE: ["se", "Sweden"], FIN: ["fi", "Finland"], RUS: ["ru", "Russia"], CZE: ["cz", "Czechia"], SVK: ["sk", "Slovakia"], SUI: ["ch", "Switzerland"], CHE: ["ch", "Switzerland"], GER: ["de", "Germany"], DEU: ["de", "Germany"], DEN: ["dk", "Denmark"], DNK: ["dk", "Denmark"], NOR: ["no", "Norway"], LAT: ["lv", "Latvia"], LVA: ["lv", "Latvia"], BLR: ["by", "Belarus"], AUT: ["at", "Austria"], ITA: ["it", "Italy"], FRA: ["fr", "France"], UKR: ["ua", "Ukraine"], KAZ: ["kz", "Kazakhstan"], SLO: ["si", "Slovenia"], SVN: ["si", "Slovenia"], GBR: ["gb", "Great Britain"], NED: ["nl", "Netherlands"], NLD: ["nl", "Netherlands"], POL: ["pl", "Poland"], EST: ["ee", "Estonia"], LTU: ["lt", "Lithuania"], HUN: ["hu", "Hungary"], JPN: ["jp", "Japan"], UZB: ["uz", "Uzbekistan"] };
const flagOf = (nat) => { const n = NATIONS[nat]; return n ? `<img class="flag" src="flags/${n[0]}.svg" width="20" height="15" alt="${n[1]}" title="${n[1]}">` : nat ? `<small>${esc(nat)}</small>` : ""; };

(() => {
  const NOW = SEASONS[0], box = $("#drawer"), GMAP = window.GOAL_MAP || null;
  // The Natural Stat Trick file has names, not ids; where the build found no match, look the goalie up by last name and club
  const HUD = () => { const h = window.ORACLE_HUD || null;
    if (h && !h.ok) { h.ok = true; h.goalies.forEach((g) => { if (g.id || !GMAP) return; const l = GMAP.goalies.filter((x) => normName(last(x[1])) === normName(last(g.n)) && !h.goalies.some((y) => y.id === x[0])); if (l.length === 1) g.id = l[0][0]; }); }
    return h; };
  const IMP = () => window.IMPACT || null, MOV = () => window.GOALIE_MOVES || null, CLUB = () => window.NHL_TEAMS || {};
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const plus = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(d);
  const heat = (r, n) => { const t = (r - 1) / Math.max(1, n - 1); return t < .5 ? `color-mix(in srgb,var(--gold) ${Math.round(t * 200)}%,var(--t-phy))` : `color-mix(in srgb,var(--t-inj) ${Math.round((t - .5) * 200)}%,var(--gold))`; };
  const day = (s, o = { day: "numeric", month: "short" }) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  const sec = (h, body, note = "") => `<section class="gf-s"><h4>${h}${note ? `<span>${note}</span>` : ""}</h4>${body}</section>`;
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
  let lastFocus = null, G = null;

  // League numbers, worked out once
  let LG = null;
  function league() {
    if (LG || !GMAP) return LG;
    const sa = sum(GMAP.daily, (d) => sum(d, (x) => x[1])), ga = sum(GMAP.daily, (d) => sum(d, (x) => x[2])), sv = 1 - ga / sa, T0 = Date.parse(GMAP.from), D = (i) => (Date.parse(GMAP.dates[i]) - T0) / 864e5;
    const race = GMAP.daily.map((d) => { let t = 0; return d.map(([i, n, g]) => [D(i), t += n * (1 - sv) - g]); });
    const by = (k) => { const o = {}; GMAP.shots.forEach((s) => { const e = o[s[k]] || (o[s[k]] = [0, 0]); e[0]++; e[1] += s[3]; }); return o; };
    return LG = { sv, race, span: Math.max(1, (Date.parse(GMAP.to) - T0) / 864e5), D, type: by(5), str: by(4) };
  }

  /* ---- Season ---- */
  // One bead per goalie, green (best) to coral; this goalie's marker is the big one. Any bead opens its goalie.
  function ranks(id) {
    const h = HUD(); if (!h) return "";
    const all = h.goalies.map((g) => { const s = byId.get(g.id)?.seasons[NOW]; return { id: g.id, n: g.n, sv: s && s.sa ? s.sv / s.sa : null, gsax: g.gsax, hd: g.hd, md: g.md }; });
    if (!all.some((g) => g.id === id)) return "";
    const rows = [["sv", "Save\u00a0%", fmtSv], ["gsax", "Goals Saved Above Expected", (v) => plus(v)], ["hd", "High-Danger Save\u00a0%", fmtSv], ["md", "Medium-Danger Save\u00a0%", fmtSv]].map(([k, name, f]) => {
      const l = all.filter((g) => g[k] != null).sort((a, b) => b[k] - a[k]), i = l.findIndex((g) => g.id === id); if (i < 0) return "";
      const r = 1 + l.filter((g) => g[k] > l[i][k]).length, lo = l[l.length - 1][k], hi = l[0][k], W = 300, x = (v) => 9 + (hi - v) / (hi - lo || 1) * (W - 18), put = [[x(l[i][k]), 0, 10.5]];
      const beads = l.map((g, j) => { if (g.id === id) return ""; const cx = x(g[k]), y = [0, -5.4, 5.4, -10.8, 10.8].find((dy) => put.every(([a, b, q]) => Math.hypot(a - cx, b - dy) >= q)) ?? 0; put.push([cx, y, 5.2]);
        return `<circle data-id="${g.id}" cx="${cx.toFixed(1)}" cy="${16 + y}" r="2.4" style="fill:${heat(j + 1, l.length)}"><title>${esc(g.n)}: ${f(g[k])}</title></circle>`; }).join("");
      return `<li><div><b>${name}</b><em>${f(l[i][k])}</em></div><strong style="--c:${heat(r, l.length)}">${r}<sup>${ord(r).slice(-2)}</sup></strong><svg viewBox="0 0 ${W} 32" role="img" aria-label="${name}: ${f(l[i][k])}, ${ord(r)} of ${l.length}"><line x1="6" x2="${W - 6}" y1="16" y2="16"/>${beads}<circle class="me" cx="${x(l[i][k]).toFixed(1)}" cy="16" r="6.5"/></svg></li>`; }).join("");
    return sec("Rank", `<ul class="gf-rank">${rows}</ul>`, `of ${all.length} goalies with ${h.minSA}+ shots`);
  }
  const months = (X, y) => { const out = []; for (let d = new Date(GMAP.from + "T00:00:00Z"); +d <= Date.parse(GMAP.to); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) if (d.getUTCDate() <= 20) out.push(`<text x="${X((+d - Date.parse(GMAP.from)) / 864e5).toFixed(1)}" y="${y}">${d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</text>`); return out.join(""); };
  // Game log: a stem from the league's save % to the goalie's, for every date they faced a shot
  function games(gi) {
    const L = league(), d = GMAP.daily[gi], W = 520, H = 150, l = 34, r = 8, X = (v) => l + v / L.span * (W - l - r), lo = .75, Y = (v) => 10 + (1 - Math.max(lo, v)) / (1 - lo) * (H - 34);
    const five = d.slice(-5), n5 = sum(five, (x) => x[1]), last5 = d.length > 5 ? `Last five: ${fmtSv(1 - sum(five, (x) => x[2]) / n5)}` : "";
    const pts = d.map(([i, n, g], j) => { const sv = 1 - g / n, x = X(L.D(i)).toFixed(1), up = sv >= L.sv;
      return `<g class="gm ${up ? "up" : "dn"}" style="--i:${j}" data-tip="<b>${day(GMAP.dates[i])}</b>${n - g} saves on ${n} shots<br>Save % ${fmtSv(sv)}"><rect x="${(x - 4).toFixed(1)}" y="0" width="8" height="${H - 20}"/><line x1="${x}" x2="${x}" y1="${Y(L.sv).toFixed(1)}" y2="${Y(sv).toFixed(1)}"/><circle cx="${x}" cy="${Y(sv).toFixed(1)}" r="${Math.max(2, Math.sqrt(n) * .72).toFixed(1)}"/></g>`; }).join("");
    return sec("Game log", `<svg class="gf-c" viewBox="0 0 ${W} ${H}" role="img" aria-label="Save percentage in each of ${d.length} games, against the league's ${fmtSv(L.sv)}">
      ${[1, .9, .8].map((v) => `<text x="0" y="${(Y(v) + 3).toFixed(1)}">${v === 1 ? "1.000" : fmtSv(v)}</text>`).join("")}<line class="lg" x1="${l}" x2="${W - r}" y1="${Y(L.sv).toFixed(1)}" y2="${Y(L.sv).toFixed(1)}"/>${pts}${months(X, H - 4)}</svg>`, last5);
  }
  // The race: goals Saved Above Average, added up game by game, with every other goalie faint behind
  function race(gi) {
    const L = league(), me = L.race[gi], v = L.race.flatMap((p) => p.map((q) => q[1])), lo = Math.min(...v), hi = Math.max(...v), W = 520, H = 170, l = 34, r = 40, X = (x) => l + x / L.span * (W - l - r), Y = (y) => 8 + (hi - y) / (hi - lo || 1) * (H - 34);
    const line = (p) => p.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(""), end = me[me.length - 1];
    return sec("Goals Saved Above Average", `<svg class="gf-c" viewBox="0 0 ${W} ${H}" role="img" aria-label="Goals Saved Above Average through the season: ${plus(end[1])} now"><line class="lg" x1="${l}" x2="${W - r}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}"/>
      ${nice(lo, hi, 4).map((t) => `<text x="0" y="${(Y(t) + 3).toFixed(1)}">${t > 0 ? "+" : ""}${String(t).replace("-", "−")}</text>`).join("")}<path class="all" d="${L.race.filter((p, i) => i !== gi && p.length > 1).map(line).join("")}"/><path class="mine" pathLength="1" d="${line(me)}"/><circle class="end" cx="${X(end[0]).toFixed(1)}" cy="${Y(end[1]).toFixed(1)}" r="5"/><text class="now" x="${(X(end[0]) + 9).toFixed(1)}" y="${(Y(end[1]) + 4).toFixed(1)}">${plus(end[1])}</text>${months(X, H - 4)}</svg>`, "against every goalie");
  }
  function rest(gi) {
    const L = league(), d = GMAP.daily[gi], b = [["Back to back", 0, 0], ["1 day", 0, 0], ["2 days", 0, 0], ["3 or more", 0, 0]];
    d.forEach(([i, n, g], j) => { if (!j) return; const k = Math.min(3, Math.max(0, L.D(i) - L.D(d[j - 1][0]) - 1)); b[k][1] += n; b[k][2] += g; });
    return sec("Rest between games", `<div class="gf-rest">${b.map(([t, n, g]) => { const sv = n ? 1 - g / n : null, thin = n < 60;
      return `<div class="${thin || sv == null ? "thin" : sv >= L.sv ? "up" : "dn"}"><b>${fmtSv(sv)}</b><span>${t}</span><small>${n} shot${n === 1 ? "" : "s"}</small></div>`; }).join("")}</div>`, "Save %");
  }
  function moments(id) {
    const I = IMP(), g = I && I.goalies.find((x) => x[0] === id); if (!g) return "";
    const v = g[7].map(([n, ga, xg]) => [n, xg - ga]), m = Math.max(6, ...I.goalies.flatMap((x) => x[7].map((c) => Math.abs(c[2] - c[1]))));
    return sec("When it matters", `<ul class="gf-div">${v.map(([n, x], i) => `<li><span>${esc(I.situations[i][1])}<small>${n} shots</small></span><div><i class="${x >= 0 ? "up" : "dn"}" style="--w:${(Math.min(1, Math.abs(x) / m) * 50).toFixed(1)}%"></i></div><b>${plus(x)}</b></li>`).join("")}</ul>`, "goals Saved Above Expected");
  }

  /* ---- Shots ---- */
  let view = "goals";
  function shotsTab(gi) {
    const L = league(), mine = GMAP.shots.filter((s) => s[0] === gi), row = GMAP.goalies[gi];
    if (!mine.length) return "";
    const map = gmMap({ g: row, view, shots: mine, league: view === "sv" ? GMAP.shots : null, dots: true, id: "gf" }).replace('viewBox="-1 -1 87 92"', 'viewBox="-1 -1 87 78"').replace(/<text[^>]*>[^<]*<\/text>/, "");
    const key = view === "sv" ? "Green saves more than the league from that spot, red fewer" : view === "goals" ? "Every dot is a goal, coloured by shot type" : "Brighter means more shots";
    const table = (k, names, LGv, tok) => { const o = {}; mine.forEach((s) => { const e = o[s[k]] || (o[s[k]] = [0, 0]); e[0]++; e[1] += s[3]; });
      return Object.entries(o).sort((a, b) => b[1][0] - a[1][0]).filter(([, e]) => e[0] >= 5).map(([i, [n, g]]) => { const sv = 1 - g / n, lg = 1 - LGv[i][1] / LGv[i][0], x = (v) => `${Math.max(0, Math.min(100, (v - .7) / .3 * 100)).toFixed(1)}%`;
        return `<li><span>${tok ? `<i style="--c:var(${tok(i)})"></i>` : ""}${esc(names(i))}<small>${g} on ${n}</small></span><div><u style="left:${x(lg)}" title="League ${fmtSv(lg)}"></u><i class="${n < 30 ? "thin" : sv >= lg ? "up" : "dn"}" style="left:${x(sv)}"></i></div><b>${fmtSv(sv)}</b></li>`; }).join(""); };
    const by = {}; mine.forEach((s) => { if (s[3] && s[6] != null) by[s[6]] = (by[s[6]] || 0) + 1; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).filter((x) => x[1] > 1).slice(0, 4);
    return sec("Scoring map", `<div class="gf-seg" role="group" aria-label="Map">${GM_VIEWS.map(([k, t]) => `<button type="button" data-view="${k}" aria-pressed="${k === view}">${t}</button>`).join("")}</div><div class="rink gf-map">${map}</div><p>${key}.</p>`)
      + sec("By shot type", `<ul class="gf-dots">${table(5, (i) => SHOT_NAMES[GMAP.shotTypes[i]] || GMAP.shotTypes[i] || "Other", L.type, (i) => SHOT_TOK[GMAP.shotTypes[i]] || "--fog")}</ul>`, "Save %, line = league")
      + sec("By strength", `<ul class="gf-dots">${table(4, (i) => ["5v5", "Opponent's power play", "Opponent short-handed", "4v4 and 3v3"][i], L.str)}</ul>`, "Save %, line = league")
      + (top.length ? sec("Scored on most by", `<ul class="gf-top">${top.map(([i, n]) => `<li><b>${esc(GMAP.shooters[i])}</b><span>${"<i></i>".repeat(n)}<em>${n}</em></span></li>`).join("")}</ul>`) : "");
  }

  /* ---- Career ---- */
  // Every season in every league: goalie-careers-data.js, written by the daily job and fetched when the sidebar first opens.
  // Until it exists, the NHL seasons table stands in.
  let asked = false;
  function loadCareers() {
    if (asked || window.GOALIE_CAREERS) return; asked = true;
    const s = document.createElement("script"); s.src = "goalie-careers-data.js";
    s.onload = () => { if (!box.hidden && G && (G.gi < 0 || tab === "career")) { const y = box.scrollTop; body(); box.scrollTop = y; } };
    document.head.append(s);
  }
  // League names as the feed writes them, checked against every league in the first live file (2026-12-24). North America is tested first;
  // anything that matches neither is grey ("Other").
  const NA = /^(OHL|WHL|QMJHL|NCAA|USports|H-East|WCHA|CHA|NCHC|ECAC|Big Ten|USHL|NAHL.*|NCDC|USPHL.*|EHLP?|BCHL|AJHL|SJHL|MJHL|OP?JHL|CCHL2?|GOJHL|NOJHL|EOJHL|MJAHL|[KVP]IJHL|LJHL|TBJBHL|NEAJBHL|EmJHL|EJEPL.*|M-Cup|(US)?NTDP|USDP|USHS.*|High.*|CEGEP|QM.*|QB?AAA.*|QCHL|MU18HL|MMHL|S?AMHL|SMHL|SMAAAHL|UMHSEHL|MHSL.*|MDHL|GNML|GTHL|CAHS|PHC|[MP]PHL.*|HPHL.*|NAPHL.*|AYHL.*|T1E.*|BEAST.*|THF.*|CSSHL.*|AEHL.*|BCEHL.*|BCMML|WAAA.*|HEO.*|ETA.*|ALLIANCE.*|NSU.*|NBPEI.*|RSEQ.*|LHPS.*|SCTA.*|Minor-.*|ON-Jr.*|1\dU .*|U1\d AAA?)$/;
  const EU = /^(SHL|Sweden.*|Elitserien|Allsvenskan|HockeyAllsvenskan|HockeyEttan|Division \d|Swe.*|J1[68].*|J20.*|U1[5-8].*|U2[01].*|SuperElit|Liiga|SM-?liiga|Mestis|Suomi.*|Fin.*|Jr\. [ABC].*|KHL|VHL|MHL|NMHL|RHL|Rus.*|Kazakhstan.*|Cz.*|Extraliga|Slovak.*|DHL Cup|DEL2?|Ger.*|DNL.*|NLA|NLB|NL|SL|MyHL|Elite Jr.*|Swiss.*|Austria|ICEHL|EBEL|AlpsHL|Alps.*|Den.*|Norway|Latvia.*|Belarus.*|EIHL|Ligue Magnus|Italy)$/i;
  const FLAGGED = /^(WC\b|WJ|WHC|OG|Hlinka)/, YOUTH = /\b(U-?(9|1[0-5])|(9|1[0-5])[UO]|M1[0-5]|PW|Bantam|Brick)/i;   // national teams the feed files under a league; under-16 hockey
  const PATHS = [["--t-dev", "NHL"], ["--t-vis", "AHL"], ["--t-bio", "ECHL"], ["--t-psy", "Europe"], ["--t-phy", "College / Juniors"], ["--mute", "Other"]];
  function path(g, tok, born) {
    const C = window.GOALIE_CAREERS, raw = C && (C.goalies[g.id] || C.goalies[g.name]); if (!raw || !raw.length) return "";
    const all = raw.map((a) => Object.fromEntries(C.cols.map((k, i) => [k, a[i]]))).filter((r) => r.gp && !(born && +r.season.slice(0, 4) < born + 16) && !YOUTH.test(`${r.league} ${r.team}`)).sort((a, b) => a.season.localeCompare(b.season));
    all.forEach((r) => { if (FLAGGED.test(r.league)) r.type = "country"; if (r.gp === 1 && r.gaa > 15) r.gaa = null; });   // a minute or two of play makes the GAA meaningless
    // The path starts with the season a goalie turns 16; the feed goes back to age 9. type: "season", "playoffs" or "country" (national team). The chart counts regular seasons only; national teams get a table of their own
    const rows = all.filter((r) => (r.type || "season") === "season"), club = all.filter((r) => r.type !== "country"), nation = all.filter((r) => r.type === "country");
    const lab = (s) => `${s.slice(2, 4)}-${s.slice(6, 8)}`, n = (v, f) => (v == null ? "–" : f(v));
    const table = (list, c) => { const seen = (a, i) => i && a[i - 1].season === a[i].season;
      return `<div style="overflow-x:auto"><table class="mini gf-path"><thead><tr><th class="l">Season</th><th class="l">Team</th><th>GP</th><th>Record</th><th>SV%</th><th>GAA</th><th>SO</th></tr></thead><tbody>${list.slice().reverse().map((r, i, a) => `<tr><td class="l">${seen(a, i) ? "" : lab(r.season)}</td><td class="l" style="--c:var(${c || tok(r.league)})">${esc(r.team)}<small>${esc(r.league)}${r.type === "playoffs" ? " playoffs" : ""}</small></td><td class="num">${r.gp}</td><td class="num">${r.w == null || r.l == null ? "–" : [r.w, r.l, r.otl].filter((v) => v != null).join("-")}</td><td class="num">${n(r.svp, fmtSv)}</td><td class="num">${n(r.gaa, fmtGaa)}</td><td class="num">${n(r.so, String)}</td></tr>`).join("")}</tbody></table></div>${list.length > 14 ? `<button type="button" class="gf-more" data-more>Show all ${list.length}</button>` : ""}`; };
    const flagged = nation.length ? sec("National team", table(nation, "--gold")) : "";
    if (!rows.length) return (club.length ? sec("Career path", table(club)) : "") + flagged;
    const years = []; for (let y = +rows[0].season.slice(0, 4); y <= +rows[rows.length - 1].season.slice(0, 4); y++) years.push(`${y}${y + 1}`);
    const by = years.map((y) => rows.filter((r) => r.season === y)), top = Math.max(...by.map((l) => sum(l, (r) => r.gp))), step = 484 / years.length, w = Math.min(30, step * .62), every = Math.ceil(years.length / 11);
    const bars = by.map((l, i) => { const x = 18 + step * (i + .5); let y = 112;
      return l.slice().sort((a, b) => PATHS.findIndex((p) => p[0] === tok(b.league)) - PATHS.findIndex((p) => p[0] === tok(a.league))).map((r) => { const h = Math.max(3, r.gp / top * 88); y -= h; return `<rect x="${(x - w / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(2, h - 2).toFixed(1)}" rx="2" style="fill:var(${tok(r.league)})" data-tip="${esc(`<b>${esc(r.team)}</b>${esc(r.league)} · ${lab(r.season)} · ${r.gp} GP`)}"/>`; }).join("")
        + (l.length ? `<text class="now" x="${x.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle">${sum(l, (r) => r.gp)}</text>` : "") + ((years.length - 1 - i) % every ? "" : `<text x="${x.toFixed(1)}" y="130" text-anchor="middle">${lab(years[i])}</text>`); }).join("");
    const used = PATHS.filter((p) => rows.some((r) => tok(r.league) === p[0]));
    return sec("Career path", `<svg class="gf-c" viewBox="0 0 520 136" role="img" aria-label="Games played each season, by league">${bars}</svg><p class="gf-key">${used.map(([t, l]) => `<span style="--c:var(${t})">${l}</span>`).join("")}</p>${table(club)}`, "regular season games") + flagged;
  }
  function career(g) {
    const M = MOV(), m = M && M.goalies[g.id], b = (M && M.bios && M.bios[g.id]) || [], born = g.born || b[0], dl = (CLUB().deals || {})[g.name], Y0 = +NOW.slice(0, 4);
    const facts = [["Age", born && age(born)], ["Born", born && day(born, { day: "numeric", month: "short", year: "numeric" })], ["Catches", g.catches === "R" ? "Right" : g.catches === "L" ? "Left" : ""], ["Height", g.ht && ht(g.ht)], ["Weight", g.wt && `${g.wt} lb`], ["Draft", g.draft]].filter((x) => x[1]);
    let deal = "";
    if (dl && (dl.ends || dl.cap)) {
      const e1 = +(dl.ends || "").slice(0, 4) || (dl.next ? +dl.next.starts.slice(0, 4) - 1 : Y0), e2 = dl.next ? +dl.next.ends.slice(0, 4) : e1;
      deal = sec("Contract", `<div class="gf-deal">${Array.from({ length: Math.max(1, e2 - Y0 + 1) }, (_, i) => `<i class="${Y0 + i > e1 ? "nx" : ""}"><span>${String(Y0 + i).slice(2)}-${String(Y0 + i + 1).slice(2)}</span></i>`).join("")}</div><p>${[dl.cap && `<b>${usd(dl.cap)}</b> cap hit`, dl.next && dl.next.cap && `<b>${usd(dl.next.cap)}</b> from ${esc(dl.next.starts)}`, dl.agent && `Agent: ${esc(dl.agent)}`, dl.agency && esc(dl.agency)].filter(Boolean).join(" · ")}</p>`);
    }
    const tok = (l) => ({ NHL: "--t-dev", AHL: "--t-vis", ECHL: "--t-bio" })[l] || (((M && M.groups) || {})[l] === "College / Juniors" || NA.test(l) ? "--t-phy" : ((M && M.groups) || {})[l] === "Europe" || EU.test(l) ? "--t-psy" : "--mute");
    const most = m ? Math.max(1, ...m.stops.map((s) => s.gp)) : 1;
    const stops = m && m.stops.some((s) => s.gp) ? sec("This season", `<ul class="gf-stops">${m.stops.filter((s) => s.gp).map((s) => `<li style="--c:var(${tok(s.league)})"><span>${esc(s.team)}<small>${esc(s.league)}</small></span><div><i style="--w:${(s.gp / most * 100).toFixed(1)}%"></i></div><b>${s.gp}</b></li>`).join("")}</ul>`, "games played") : "";
    const ss = SEASONS.filter((s) => (g.seasons || {})[s]), P = ss.slice().reverse().map((s) => g.seasons[s].svp).filter((v) => v != null);
    let trend = "";
    if (P.length > 1) { const lo = Math.min(...P) - .006, hi = Math.max(...P) + .006, X = (i) => 40 + i * 440 / (P.length - 1), Y = (v) => 26 + (hi - v) / (hi - lo) * 62, k = ss.slice().reverse();
      trend = `<svg class="gf-c" viewBox="0 0 520 112" role="img" aria-label="Save percentage by season"><path class="mine" pathLength="1" d="${P.map((v, i) => `${i ? "L" : "M"}${X(i)} ${Y(v).toFixed(1)}`).join("")}"/>${P.map((v, i) => `<circle class="end" cx="${X(i)}" cy="${Y(v).toFixed(1)}" r="4.5"/><text class="now" x="${X(i)}" y="${(Y(v) - 11).toFixed(1)}" text-anchor="middle">${fmtSv(v)}</text><text x="${X(i)}" y="108" text-anchor="middle">${k[i]}</text>`).join("")}</svg>`; }
    const table = ss.length ? sec("NHL seasons", `${trend}<div style="overflow-x:auto"><table class="mini"><thead><tr><th class="l">Season</th><th class="l">Team</th><th>GP</th><th>W-L-OTL</th><th>SV%</th><th>GAA</th><th>SO</th></tr></thead><tbody>${ss.map((s) => { const d = g.seasons[s]; return `<tr><td class="l">${s}</td><td class="l">${esc(d.team)}</td><td class="num">${d.gp}</td><td class="num">${d.w}-${d.l}-${d.otl}</td><td class="num">${fmtSv(d.svp)}</td><td class="num">${fmtGaa(d.gaa)}</td><td class="num">${d.so}</td></tr>`; }).join("")}</tbody></table></div>`) : "";
    return (facts.length ? sec("Bio", `<dl class="gf-bio">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`) : "") + deal + stops + (path(g, tok, +String(born || 0).slice(0, 4)) || table);
  }

  /* ---- Emergency backups (Goldy, 2026-12-27): data/depth/ebug-profiles.csv, by way of build_nhl_teams.py ---- */
  function ebug(g) {
    const e = g.ebug, facts = [["Age", e.age], ["From", e.home], ["Catches", g.catches === "R" ? "Right" : g.catches === "L" ? "Left" : ""], ["Drafted", e.drafted]].filter((x) => x[1]);
    return (facts.length ? sec("Bio", `<dl class="gf-bio">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`) : "")
      + (e.job ? sec("Day job", `<p class="gf-say">${esc(e.job)}</p>`) : "") + (e.called_on ? sec("On call", `<p class="gf-say">${esc(e.called_on)}</p>`) : "")
      + (e.path.length ? sec("Hockey path", `<ul class="gf-way">${e.path.map(([y, t, l, n]) => `<li><span>${esc(y)}</span><b>${esc(t)}<small>${esc(l)}${n ? ` · ${esc(n)}` : ""}</small></b></li>`).join("")}</ul>`) : "")
      + `<p>An emergency backup dresses in No. 00, and only plays if the club's goalies can't.</p>`;
  }

  /* ---- Workload (Goldy, 2026-12-29): workload-data.js ---- */
  function workload(g, club) {
    const W = window.WORKLOAD; if (!W) return "";
    const mine = (c) => (W.clubs[c] || []).filter((x) => x[4].some((y) => y[0] === g.id && y[3])), clubs = Object.keys(W.clubs).filter((c) => mine(c).length), end = Date.parse(W.asOf), recent = (d) => end - Date.parse(d) < 14 * 864e5;
    const li = (t, n, of, c = "--t-dev") => (of ? `<li style="--c:var(${c})"><span>${t}</span><div><i style="--w:${(n / of * 100).toFixed(1)}%"></i></div><b>${n}/${of}</b></li>` : "");
    let out = "";
    if (clubs.length) {
      const c = clubs.includes(club) ? club : clubs.sort((a, b) => (mine(a).pop()[0] < mine(b).pop()[0] ? 1 : -1))[0], st = mine(c), all = clubs.length > 1 ? W.clubs[c].filter((x) => x[0] >= st[0][0]) : W.clubs[c];
      const sa = sum(st, (x) => x[4].find((y) => y[0] === g.id)[1]), R = (x) => W.rank[x[1]], cut = (t, f) => li(t, st.filter(f).length, all.filter(f).length);
      out += sec("Workload", `<dl class="gf-bio"><div><dt>Starts</dt><dd>${st.length} of ${all.length}</dd></div><div><dt>Shots a start</dt><dd>${(sa / st.length).toFixed(1)}</dd></div><div><dt>Starts, last 14 days</dt><dd>${st.filter((x) => recent(x[0])).length}</dd></div></dl>`)
        + sec("Who gets the start", `<ul class="gf-stops">${cut("Top-10 teams", (x) => R(x) <= 10)}${cut("Middle 10", (x) => R(x) > 10 && R(x) <= 20)}${cut("Bottom 12", (x) => R(x) > 20)}${cut("Division games", (x) => W.div[x[1]] === W.div[c])}${cut("Back-to-backs", (x) => x[5])}${cut("Home", (x) => x[2])}${cut("Road", (x) => !x[2])}</ul>`, `share of ${esc(c)} games`);
    }
    const m = (W.minors || {})[g.name] || [];
    if (m.length) out += sec("AHL and ECHL workload", `<dl class="gf-bio"><div><dt>Games</dt><dd>${m.length}</dd></div><div><dt>Shots a game</dt><dd>${(sum(m, (x) => x[5]) / m.length).toFixed(1)}</dd></div><div><dt>Games, last 14 days</dt><dd>${m.filter((x) => recent(x[1])).length}</dd></div></dl>`);
    return out;
  }

  /* ---- The sidebar ---- */
  // The contract in one line under the name, on every tab (Goldy, 2026-12-29: contracts live in the sidebar, not on the chart); Career has it year by year
  const usd = (v) => (v >= 1e6 ? `$${+(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1e3)}K`);
  function deal(name) {
    const d = (CLUB().deals || {})[name]; if (!d || !(d.ends || d.cap || d.next)) return "";
    const one = (x) => [x.cap && `<b>${usd(x.cap)}</b>`, x.ends && `through ${esc(x.ends)}`].filter(Boolean).join(" ");
    return `<p class="gf-pay">${[one(d), d.next && one(d.next)].filter(Boolean).join(", then ")}</p>`;
  }
  let tab = "season";
  const TABS = [["season", "Season"], ["shots", "Shots"], ["career", "Career"]];
  function body() {
    const g = G.g, gi = G.gi, el = $("#gfBody");
    box.querySelectorAll("[data-tab]").forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    const html = g.ebug ? ebug(g) : gi < 0 ? workload(g, G.club) + career(g) : tab === "career" ? career(g) : tab === "shots" ? shotsTab(gi) : workload(g, G.club) + ranks(g.id) + games(gi) + race(gi) + rest(gi) + moments(g.id);
    const credit = gi >= 0 && tab === "season" && html.includes("gf-rank") ? `Rank data courtesy of <a href="https://www.naturalstattrick.com" target="_blank" rel="noopener noreferrer">Natural Stat Trick</a>. ` : "";
    el.innerHTML = (html || `<p>No numbers for this goalie yet.</p>`) + `<p class="gf-src">${credit}${g.id ? `<a href="https://www.nhl.com/player/${g.id}" target="_blank" rel="noopener noreferrer">NHL.com profile ↗</a>` : ""}${g.ebug ? `Source: ${g.ebug.src.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${{ "nhl.com": "NHL.com", "dailyfaceoff.com": "Daily Faceoff", "prohockeyrumors.com": "Pro Hockey Rumors" }[new URL(u).hostname.replace("www.", "")] || "link"} ↗</a>`).join(" ")}` : ""}</p>`;
  }
  // extra: what NHL Depth Charts knows about a goalie who isn't in goalies-data.js ({id, name, club, born, nat, catches, draft, ebug})
  window.openGoalie = function (id, extra) {
    const known = byId.get(id), M = MOV(), b = (M && M.bios && M.bios[id]) || []; if (!known && !extra) return;
    const g = known || { seasons: {}, team: extra.club, ...extra }, gi = GMAP && id ? GMAP.goalies.findIndex((x) => x[0] === id) : -1;
    const club = (extra && extra.club) || teamOf(g.team), s = (g.seasons || {})[NOW], h = HUD()?.goalies.find((x) => x.id === id), again = !box.hidden;
    if (!again) lastFocus = document.activeElement;
    G = { club, g: { ...g, id }, gi: gi >= 0 && GMAP.daily[gi].length ? gi : -1 };
    const nums = s ? [[s.gp, "Games"], [`${s.w}-${s.l}-${s.otl}`, "Record"], [fmtSv(s.svp), "Save %"], [fmtGaa(s.gaa), "GAA"], ...(h ? [[plus(h.gsax), "GSAx"]] : [])] : [];
    box.style.setProperty("--p", (TEAMS[club] || ["", "#33465e"])[1]);
    box.innerHTML = `<header class="gf-h"><button class="close" id="drClose" aria-label="Close profile">×</button><small>${esc((TEAMS[club] || [club])[0])}</small><h2 id="drName">${esc(document.documentElement.classList.contains("inzone") ? GRP_JERSEY.last(g.name) : g.name)}</h2><div class="gf-id">${g.ebug ? "Emergency backup · No. 00" : flagOf(g.nat || b[1])}</div>${g.ebug ? "" : deal(g.name)}
        ${nums.length ? `<dl class="gf-n">${nums.map(([v, l]) => `<div><dd>${v}</dd><dt>${l}</dt></div>`).join("")}</dl>` : ""}</header>
      ${G.gi >= 0 ? `<div class="gf-tabs" role="tablist" aria-label="Goalie profile">${TABS.map(([k, t]) => `<button type="button" role="tab" id="gf-${k}" data-tab="${k}" aria-controls="gfBody">${t}</button>`).join("")}</div>` : ""}
      <div class="gf-b" id="gfBody"${G.gi >= 0 ? ` role="tabpanel"` : ""}></div>`;
    body(); loadCareers();
    box.hidden = false; $("#scrim").hidden = false; box.scrollTop = 0;
    $("#drClose").focus({ preventScroll: true });
  };
  const close = () => { box.hidden = true; $("#scrim").hidden = true; hideTip(); lastFocus?.focus?.(); };
  $("#scrim").addEventListener("click", close);
  box.addEventListener("click", (e) => {
    if (e.target.closest("#drClose")) return close();
    const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; body(); return; }
    const more = e.target.closest("[data-more]"); if (more) { more.previousElementSibling.querySelector("table").classList.add("all"); more.previousElementSibling.setAttribute("tabindex", "-1"); more.previousElementSibling.focus({ preventScroll: true }); more.remove(); return; }
    const v = e.target.closest("[data-view]"); if (v) { view = v.dataset.view; const y = box.scrollTop; body(); box.scrollTop = y; box.querySelector(`[data-view="${view}"]`).focus({ preventScroll: true }); return; }
    const o = e.target.closest("circle[data-id]"); if (o) openGoalie(+o.dataset.id);
  });
  box.addEventListener("mousemove", (e) => { const g = e.target.closest("[data-tip]"), d = e.target.closest(".gd[data-gi]");
    if (g) return showTip(e, g.dataset.tip);
    if (d) { const s = GMAP.shots[+d.dataset.gi]; return showTip(e, `<b>${esc(GMAP.shooters[s[6]] || "Goal")}</b>${esc(SHOT_NAMES[GMAP.shotTypes[s[5]]] || "")}${s[7] != null ? ` · ${day(GMAP.dates[s[7]])}` : ""}`); }
    hideTip(); });
  box.addEventListener("mouseleave", () => hideTip());
  document.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") return close();
    const t = document.activeElement?.dataset?.tab, i = TABS.findIndex((x) => x[0] === t);
    if (i >= 0 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { tab = TABS[(i + (e.key === "ArrowRight" ? 1 : 2)) % 3][0]; body(); $(`#gf-${tab}`).focus(); }
    if (e.key === "Tab") { const f = [...box.querySelectorAll("button:not([tabindex='-1']),a[href]")], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
})();
