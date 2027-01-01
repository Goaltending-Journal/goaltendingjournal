/* Injury Tracker (Goldy, 2026-12-28; the look was called "Road Back"): every NHL goalie who is out, a steel bar for the time missed and a lit road from today to the expected return.
   Data: goalie-out-data.js (build_goalie_out.py). GRP_OUT(stage, opts) draws it, with the same opts as GRP_WIRE (goalie-wire.js);
   open(id, name, club) shows a goalie's profile. nhl-teams-panel.js opens it from the Injury Tracker tile. */
window.GRP_OUT = (stage, { teams, art, number, open }) => {
  const D = window.GOALIE_OUT, METAL = GRP_SKIN.metal, ms = (d) => Date.parse(d + "T00:00:00Z"), h = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const day = (d) => new Date(ms(d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const NEXT = D.to.slice(0, 4) + "-07-01", now = ms(D.asOf), A = Math.min(ms(D.from), now - 864e5);
  const Z = Math.max(ms(D.to), now + 14 * 864e5, ...D.goalies.map((g) => (g[5] && g[5] < NEXT ? ms(g[5]) : 0)));
  const TODAY = 26, END = 86;   // percent across: today, and the last day before "Next season"
  const x = (d) => { const t = ms(d); return t <= now ? Math.max(0, ((t - A) / (now - A)) * TODAY) : TODAY + ((t - now) / (Z - now)) * (END - TODAY); };
  const sweater = (c, id) => `<svg class="rb-jy" viewBox="0 0 60 46" aria-hidden="true">${art(teams[c], number(id))}</svg>`;
  // Month names, leaving room round Today; a phone keeps fewer (class m)
  let ticks = "", last = -99, wide = -99;
  for (let d = new Date(A + 6048e5); d <= Z; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const s = d.toISOString().slice(0, 10), p = x(s); if (Math.abs(p - TODAY) < 9 || p - last < 7) continue; last = p;
    const m = p - wide < 17 || Math.abs(p - TODAY) < 24; if (!m) wide = p;
    ticks += `<span class="${m ? "m" : ""}" style="left:${p}%">${d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>`;
  }
  const due = (back) => !back ? "No date yet" : back >= NEXT ? "Next season" : ms(back) <= now ? "Any day" : day(back);
  const row = ([id, name, club, status, since, back, early], i) => {
    const far = back >= NEXT, none = !back, a = x(since), when = due(back);
    const e = far ? 100 : none ? TODAY : Math.max(TODAY + .6, x(back)), cut = name.lastIndexOf(" ") + 1, tag = open ? "button" : "div";
    return `<li><${tag} ${open ? `type="button" data-i="${i}"` : ""} class="rb-r" style="--c:${METAL[club][0]}">${sweater(club, id)}<span class="nm"><b><span class="fn">${h(name.slice(0, cut))}</span>${h(name.slice(cut))}</b><small>${club}<span class="fn">, ${h(status)}</span></small></span>
      <span class="tk"><i class="gone${early ? " f" : ""}" style="left:${a}%;width:${TODAY - a}%" title="Out since ${early ? "before " : ""}${day(since)}"></i><i class="now"></i>${none ? "" : `<i class="road" style="width:${e - TODAY}%;animation-delay:${i * 60}ms"></i>`}${none || far ? "" : `<i class="end" style="left:${e}%"></i>`}<em${e > 78 ? ` class="far"` : ""} style="left:${e}%">${when}</em></span></${tag}></li>`;
  };
  const show = () => {
    stage.style.cssText = "--p:#6b5326;--s:#C9A45C";
    stage.innerHTML = `<div class="tm-head"><div><small>NHL</small><h3>Injury Tracker</h3></div></div>` + (D.goalies.length ? `<div class="rb"><div class="rb-r rb-ax" aria-hidden="true"><span></span><span></span><span class="tk">${ticks}<span class="n" style="left:${TODAY}%">Today</span></span></div><ul>${D.goalies.map(row).join("")}</ul></div>` : `<p class="rb-none">No goalies are out today.</p>`);
  };
  stage.addEventListener("click", (e) => { const b = e.target.closest(".rb-r[data-i]"); if (b && open) { const g = D.goalies[+b.dataset.i]; open(g[0], g[1], g[2]); } });
  return { open: show, back: due };
};
