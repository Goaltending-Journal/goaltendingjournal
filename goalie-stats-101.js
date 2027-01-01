/* Stats 101, the last tab of Goalie Radar on GoalieZone (#nstSec on goalies.html; Advanced Stats 101 on the GRP site until 2026-12-31): one followed goalie runs through every lesson. Each lesson opens with
   that goalie's own sum, and every chart on the page marks them in gold. Clicking a goalie in any chart follows them.
   Data: oracle-hud-data.js (Natural Stat Trick, all situations), impact-data.js and goalies-uncertainty-data.js. The charts
   for GSAA, GSAx, Impact GSAx, save % ranges, workload and save % against GAA keep their own scripts; they ask followed()
   who to include and redraw on the "stats101" event. Reuses the page's $, esc, store, byId, last, fmtSv, nice, chartW,
   color, teamOf, showTip, hideTip and openGoalie. */
(function stats101() {
  const D = window.ORACLE_HUD, sec = $("#nstSec"); if (!D || !D.goalies.length || !sec) return;
  const ALL = [...D.goalies, ...D.more].filter((g) => g.id && g.sa), KN = D.goalies, find = (id) => ALL.find((g) => g.id === id);
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0), one = (v) => v.toFixed(1), sg = (v, d = 1) => Math.abs(v) < .5 / 10 ** d ? (0).toFixed(d) : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const goals = (g, k) => g[k] == null ? 0 : Math.round(g[k + "n"] * (1 - g[k]));
  const LV = [["hd", "High danger"], ["md", "Medium danger"], ["ld", "Low danger"]];
  const LG = Object.fromEntries(LV.map(([k]) => [k, 1 - sum(ALL, (g) => goals(g, k)) / sum(ALL, (g) => g[k + "n"])]));
  LG.rest = 1 - sum(ALL, (g) => goals(g, "md") + goals(g, "ld")) / sum(ALL, (g) => g.mdn + g.ldn);
  LG.xgs = sum(ALL, (g) => g.gsax + g.ga) / sum(ALL, (g) => g.sa);
  const rest = (g) => 1 - (goals(g, "md") + goals(g, "ld")) / (g.mdn + g.ldn);
  const saved = +store.get("s101:goalie", 0), api = window.STATS_101 = { id: find(saved) ? saved : KN[0].id, follow };
  const mark = document.head.appendChild(document.createElement("style"));

  /* ---------- the sums ---------- */
  const row = (...p) => `<div class="s1-eq">${p.map((x) => typeof x === "string" ? `<i>${x}</i>` : `<div${x[2] ? ` class="${x[2]}"` : ""}><b>${x[0]}</b><span>${x[1]}</span></div>`).join("")}</div>`;
  const tone = (v) => "s1-r " + (v > 0 ? "good" : v < 0 ? "bad" : "");
  const SUMS = {
    1: (g, n) => row([g.sa - g.ga, `saves by ${n}`], "÷", [g.sa, "shots faced"], "=", [fmtSv((g.sa - g.ga) / g.sa), `Save %, league ${fmtSv(D.lg)}`, "s1-r"])
      + (g.toi ? row([g.ga, `${g.ga === 1 ? "goal" : "goals"} allowed`], "÷", [one(g.toi / 60), "60-minute games"], "=", [(60 * g.ga / g.toi).toFixed(2), "GAA", "s1-r"]) : ""),
    2: (g, n) => row([one(g.ga + g.gsaa), "goals an average goalie allows"], "−", [g.ga, `${g.ga === 1 ? "goal" : "goals"} ${n} allowed`], "=", [sg(g.gsaa), "GSAA", tone(g.gsaa)]),
    4: (g, n) => row([one(g.ga + g.gsax), "Expected Goals against"], "−", [g.ga, `${g.ga === 1 ? "goal" : "goals"} ${n} allowed`], "=", [sg(g.gsax), "GSAx", tone(g.gsax)]),
    5: (g) => g.war == null ? "" : row([sg(g.gsar), "Goals Above Replacement"], "÷", [D.gpw.toFixed(1), "goals per win"], "=", [sg(g.war), "WAR", tone(g.war)]),
    6: (g, n) => { const m = (window.IMPACT?.goalies || []).find((x) => x[0] === g.id); return m ? row([sg(m[5]), `GSAx for ${n}`], "→", [sg(m[6]), "Impact GSAx", tone(m[6])]) : ""; },
    7: (g, n) => { const S = UN.seasons[state.season], u = S && S.goalies[g.id]; return u ? row([fmtSv((g.sa - g.ga) / g.sa), `${n} so far`], "→", [`${fmtSv(u.lo)} to ${fmtSv(u.hi)}`, "likely true Save %", "s1-r"]) : ""; }
  };

  /* ---------- lesson 3: a goalie's three danger levels against the league, then everyone ---------- */
  function danger(g) {
    $("#s1-dz").innerHTML = LV.map(([k, t]) => {
      const all = KN.map((x) => x[k]).filter((v) => v != null), lo = Math.min(...all, g[k] ?? 1), hi = Math.max(...all, g[k] ?? 0), X = (v) => 100 * (v - lo) / (hi - lo || 1);
      return `<div class="s1-dr"><span>${t}<small>${g[k + "n"]} shots</small></span><div class="s1-tr"><u style="left:${X(LG[k])}%"></u>${g[k] == null ? "" : `<i class="${g[k] >= LG[k] ? "good" : "bad"}" style="left:${X(g[k])}%"></i>`}</div><b>${g[k] == null ? "–" : fmtSv(g[k])}</b><em>league ${fmtSv(LG[k])}</em></div>`;
    }).join("");
  }
  function hdPlot() {
    const el = $("#c-s1hd"), me = find(api.id), q = (KN.includes(me) ? KN : [...KN, me]).filter((g) => g.hd != null && g.mdn + g.ldn > 0);
    const W = chartW(el), nar = W < 560, H = nar ? 320 : 380, m = { l: 52, r: 20, t: 14, b: 40 };
    const ext = (f, l) => { const v = q.map(f).concat(l), a = Math.min(...v), b = Math.max(...v), p = (b - a) * .08; return [a - p, b + p]; };
    const [x0, x1] = ext((g) => g.hd, LG.hd), [y0, y1] = ext(rest, LG.rest), top = Math.max(...q.map((g) => g.sa));
    const X = (v) => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), Y = (v) => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b), R = (g) => 3.5 + 9 * Math.sqrt(g.sa / top);
    const score = (g) => (g.hd - LG.hd) / (x1 - x0) + (rest(g) - LG.rest) / (y1 - y0), lab = new Set([...q].sort((a, b) => score(b) - score(a)).slice(0, nar ? 2 : 4).concat(me));
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="High-danger save percentage against save percentage on all other shots">`
      + nice(x0, x1, nar ? 4 : 6).map((v) => `<line class="gl" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text class="ax" x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${fmtSv(v)}</text>`).join("")
      + nice(y0, y1, 5).map((v) => `<line class="gl" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${m.l - 8}" y="${Y(v) + 3}" text-anchor="end">${fmtSv(v)}</text>`).join("")
      + `<path d="M${X(LG.hd)} ${m.t}V${H - m.b}M${m.l} ${Y(LG.rest)}H${W - m.r}" stroke="var(--mute)" stroke-dasharray="4 4"/><text class="ax" x="${W - m.r}" y="${H - 6}" text-anchor="end">HIGH-DANGER SAVE % →</text><text class="ax" x="${m.l}" y="${H - 6}">↑ ${nar ? "OTHER SHOTS" : "SAVE % ON EVERYTHING ELSE"}</text>`
      + (nar ? "" : `<text class="ax" x="${W - m.r - 4}" y="${m.t + 12}" text-anchor="end">STRONG EVERYWHERE</text>`)
      + [...q].sort((a, b) => b.sa - a.sa).map((g) => `<circle class="dot" data-id="${g.id}" data-k="hd" cx="${X(g.hd).toFixed(1)}" cy="${Y(rest(g)).toFixed(1)}" r="${R(g).toFixed(1)}" fill="${color(g.t)}" fill-opacity=".85" stroke="var(--ice)"/>`).join("")
      + [...lab].filter((g) => q.includes(g)).map((g) => { const end = X(g.hd) > W - 90; return `<text x="${X(g.hd) + (end ? -1 : 1) * (R(g) + 4)}" y="${Y(rest(g)) + 4}"${end ? ' text-anchor="end"' : ""} class="s1-lab">${esc(last(g.n))}</text>`; }).join("") + "</svg>";
  }

  /* ---------- lesson 5: WAR ---------- */
  function warBars() {
    const el = $("#c-s1war"), all = KN.filter((g) => g.war != null).sort((a, b) => b.war - a.war); $("#s1-war").hidden = !all.length; if (!all.length) return;
    const me = find(api.id), list = all.slice(0, 15); if (!list.includes(me)) list.push(me);
    const W = chartW(el), nar = W < 560, r = 26, m = { l: nar ? 116 : 170, r: 52, t: 4, b: 24 }, H = m.t + m.b + list.length * r, lo = Math.min(0, ...list.map((g) => g.war)), hi = Math.max(...list.map((g) => g.war), .5);
    const X = (v) => m.l + (v - lo) / (hi - lo) * (W - m.l - m.r);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Wins Above Replacement, top 15 goalies">` + nice(lo, hi, nar ? 3 : 5).map((v) => `<line class="gl" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text class="ax" x="${X(v)}" y="${H - 6}" text-anchor="middle">${v}</text>`).join("")
      + list.map((g, i) => { const y = m.t + i * r, c = y + r / 2, rk = all.indexOf(g); return `<g class="dot" data-id="${g.id}" data-k="war"><rect x="0" y="${y}" width="${W}" height="${r}" fill="transparent"/><text x="${m.l - 8}" y="${c + 4}" text-anchor="end" style="fill:var(--chalk)"><tspan style="fill:var(--mute)">${rk < 0 ? "–" : rk + 1}</tspan> ${esc(last(g.n))} <tspan style="fill:var(--mute)">${esc(g.t)}</tspan></text><rect x="${X(Math.min(0, g.war))}" y="${c - 4}" width="${Math.max(1.5, Math.abs(X(g.war) - X(0)))}" height="8" fill="${g.war < 0 ? "var(--bad)" : "var(--good)"}"/><text x="${X(Math.max(0, g.war)) + 7}" y="${c + 4}" style="fill:var(--chalk);font-family:var(--f-data)">${g.war.toFixed(1)}</text></g>`; }).join("") + "</svg>";
  }

  /* ---------- following ---------- */
  function follow(id) { if (!find(id)) { openGoalie(id); return; } api.id = id; store.set("s101:goalie", id); render(); dispatchEvent(new Event("stats101")); }
  function render() {
    const g = find(api.id), n = last(g.n);
    pick.value = g.id; $("#s1Open").hidden = !byId.has(g.id);
    mark.textContent = `#nstSec circle.dot[data-id="${g.id}"]{stroke:var(--gold);stroke-width:3}#nstSec g.dot[data-id="${g.id}"]>rect:first-child{fill:color-mix(in srgb,var(--gold) 20%,transparent)}#nstSec .ln[data-id="${g.id}"]{stroke:var(--gold)!important;stroke-width:3}#nstSec li[data-id="${g.id}"] .nm,#impTbl tr:has([data-id="${g.id}"]) .imp-who,#nstTbl tr[data-id="${g.id}"] td:first-child b{color:var(--gold)}`;
    sec.querySelectorAll(".s1-sum").forEach((el) => { const h = SUMS[el.dataset.sum]?.(g, esc(n)) || ""; el.innerHTML = h; el.hidden = !h; });
    const x = (g.gsax + g.ga) / g.sa, d = x - LG.xgs;
    $("#s1-look").textContent = `The shots ${n} faced had an average goal chance of ${(100 * x).toFixed(1)}%, against ${(100 * LG.xgs).toFixed(1)}% for the league: ${Math.abs(d) < .002 ? "about the usual mix" : d < 0 ? "an easier mix than most" : "a harder mix than most"}.`;
    danger(g); hdPlot(); warBars();
  }
  /* The Basics: the two goalies with nearly the same save % and the widest gap in GSAx, 300+ shots each */
  const pool = KN.filter((g) => g.sa >= 300), svp = (g) => 1 - g.ga / g.sa; let pair = null;
  for (const a of pool) for (const b of pool) if (a.gsax > 1 && b.gsax < -1 && Math.abs(svp(a) - svp(b)) <= .002 && (!pair || a.gsax - b.gsax > pair[0].gsax - pair[1].gsax)) pair = [a, b];
  if (pair) $("#s1-pair").textContent = `This season, ${pair.map((g) => `${last(g.n)} (${fmtSv(svp(g))})`).join(" and ")} have nearly the same Save %. Once shot quality counts, ${last(pair[0].n)} has saved ${one(pair[0].gsax)} goals more than expected, and ${last(pair[1].n)} has allowed ${one(-pair[1].gsax)} more than expected.`;
  const pick = $("#s1Goalie");
  pick.innerHTML = [...ALL].sort((a, b) => last(a.n).localeCompare(last(b.n))).map((g) => `<option value="${g.id}">${esc(GRP_JERSEY.short(g.n, ALL.map((x) => x.n)))} · ${esc(g.t)}</option>`).join("");
  pick.addEventListener("change", () => follow(+pick.value));
  $("#s1Open").addEventListener("click", () => openGoalie(api.id));
  if (D.gpw) $("#s1-gpw").textContent = `This season, about ${D.gpw.toFixed(1)} goals are worth one win.`;
  sec.addEventListener("mousemove", (e) => {
    const c = e.target.closest('[data-k="hd"],[data-k="war"]'); if (!c) return; const g = find(+c.dataset.id);
    showTip(e, `<b>${esc(last(g.n))}</b>${esc(g.t)} · ${g.gp} GP · ${g.sa} shots<br>` + (c.dataset.k === "hd" ? `High danger ${fmtSv(g.hd)} on ${g.hdn} · everything else ${fmtSv(rest(g))}` : `WAR ${sg(g.war, 2)} · GSAx ${sg(g.gsax)}`));
  });

  // jumps scroll this page alone: a plain # link would also push GoalieZone's own page up on a phone
  api.jump = (id) => { const l = document.getElementById(id); if (l) scrollTo(0, l.getBoundingClientRect().top + scrollY - $(".s1-follow").offsetHeight - 4); };
  sec.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]:not([data-go])'); if (a) { e.preventDefault(); api.jump(a.hash.slice(1)); } });

  /* ---------- lesson names in the bar ---------- */
  const less = [...sec.querySelectorAll(".s1-l")];
  const NAMES = ["Primer", "GSAA", "Shot Quality", "GSAx", "WAR", "Impact", "Sample Size", "Basics"];
  $("#s1Nav").innerHTML = less.map((l, i) => `<li><a href="#${l.id}">${NAMES[i]}</a></li>`).join("");
  const links = [...sec.querySelectorAll("#s1Nav a")];
  // the lesson under the bar is lit, by scroll position in this page (an observer would measure from GoalieZone's own window)
  const light = () => { const bar = $(".s1-follow").getBoundingClientRect(); if (!bar.height) return; const y = bar.bottom + 40, at = Math.max(0, less.findLastIndex((l) => l.getBoundingClientRect().top <= y)); if (links[at].hasAttribute("aria-current")) return; links.forEach((a, i) => a.toggleAttribute("aria-current", i === at)); const ol = $("#s1Nav"); ol.scrollLeft = links[at].offsetLeft - (ol.clientWidth - links[at].offsetWidth) / 2; };
  addEventListener("scroll", light, { passive: true }); new ResizeObserver(light).observe(sec);

  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { hdPlot(); warBars(); }, 150); });
  render(); dispatchEvent(new Event("stats101"));
})();
