/* Monthly Brief view on the Briefs page (Goldy picked option A, 2026-12-02): a publishing record strip,
   a journal-style masthead, and the issue's Markdown (monthly-brief/YYYY-MM.md) drawn in GRP type. */
(function () {
  const box = document.getElementById("monthly"), I = window.GRJ_MONTHLY || [];
  if (!box) return;
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MF = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ym = (s) => { const m = String(s).match(/(\d{4})-(\d\d)/); return m ? [+m[1], +m[2] - 1] : null; };
  const day = (d) => { const m = String(d || "").match(/(\d{4})-(\d\d)-(\d\d)/); return m ? `${+m[3]} ${MF[+m[2] - 1]} ${m[1]}` : ""; };
  const TOPIC = { "hip & groin": "hip", "injury & safety": "inj", "equipment": "eq", "vision & anticipation": "vis", "physiology & training": "phy",
    "movement & biomechanics": "bio", "psychology & cognition": "psy", "development & coaching": "dev", "performance analytics": "stats" };
  const inline = (t) => esc(t)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|[\w./#-]+)\)/g, (m, a, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${a}</a>`)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, "$1<i>$2</i>");
  const cell = (c) => { const k = TOPIC[c.toLowerCase().replace(/&amp;/g, "&")]; return k ? `<span class="tp" style="--c:var(--t-${k})">${esc(c)}</span>` : inline(c); };

  // The issue file: the h1 and the bold masthead line are drawn by the view; the italic opener is the digest note
  function md(src) {
    const L = src.replace(/<!--[\s\S]*?-->/g, "").replace(/\r/g, "").split("\n"), out = [];
    let i = 0, note = false;
    while (i < L.length) {
      const l = L[i];
      if (!l.trim() || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { i++; continue; }
      let m;
      if (/^#\s/.test(l) || /^\*\*(Issue|Brief)\s/.test(l)) { i++; continue; }
      if ((m = l.match(/^(#{2,4})\s+(.+?)\s*#*$/))) {
        const n = m[1].length; let t = m[2];
        if (n === 2) { const k = t.match(/^(\d+)\.\s+(.*)$/); out.push(`<h3>${k ? `<span>${k[1].padStart(2, "0")}</span>` : ""}${inline(k ? k[2] : t)}</h3>`); }
        else out.push(`<h4>${inline(t)}</h4>`);
        i++; continue;
      }
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(L[i + 1] || "")) {
        const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const hd = row(l); i += 2; const rows = [];
        while (i < L.length && /^\s*\|/.test(L[i])) rows.push(row(L[i++]));
        out.push(`<div class="tw"><table><thead><tr>${hd.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${cell(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
        continue;
      }
      if (/^>\s?/.test(l)) { const q = []; while (i < L.length && /^>\s?/.test(L[i])) q.push(L[i++].replace(/^>\s?/, "")); out.push(`<blockquote>${md(q.join("\n"))}</blockquote>`); continue; }
      if ((m = l.match(/^(\s*)([-*+]|\d+[.)])\s+/))) {
        const ord = /\d/.test(m[2]), items = [];
        while (i < L.length && (m = L[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/))) {
          let txt = m[3]; i++;
          while (i < L.length && L[i].trim() && !/^(\s*)([-*+]|\d+[.)])\s+/.test(L[i]) && !/^#{1,4}\s/.test(L[i])) txt += " " + L[i++].trim();
          items.push((m[1].length >= 2 ? '<li class="sub">' : "<li>") + inline(txt) + "</li>");
        }
        out.push(`<${ord ? "ol" : "ul"}>${items.join("")}</${ord ? "ol" : "ul"}>`); continue;
      }
      const p = [l.trim()]; i++;
      while (i < L.length && L[i].trim() && !/^(#{1,4}\s|>|\s*([-*+]|\d+[.)])\s|\s*\||\s*-{3,}\s*$)/.test(L[i])) p.push(L[i++].trim());
      const txt = p.join(" "), wrapped = /^\*[^*].*\*$/.test(txt);
      if (wrapped && !note) { note = true; out.push(`<p class="note">${inline(txt.slice(1, -1))}</p>`); }
      else if (wrapped && /^\*Next (issue|brief)/i.test(txt)) out.push(`<p class="next">${inline(txt.slice(1, -1))}</p>`);
      else out.push(`<p>${inline(txt)}</p>`);
    }
    return out.join("\n");
  }

  box.innerHTML = `<h2 id="h-monthly" class="sr">Monthly Briefs</h2>
    <div class="mb-rec" id="mb-rec"></div>
    <article class="mb-issue" id="mb-issue" aria-live="polite"></article>`;
  const rec = document.getElementById("mb-rec"), art = document.getElementById("mb-issue");
  if (!I.length) { art.innerHTML = `<p class="note">The first Brief is on its way.</p>`; return; }

  const byKey = new Map(I.map((x) => [x.month, x]));
  const last = ym(I[0].month), next = last[1] === 11 ? [last[0] + 1, 0] : [last[0], last[1] + 1];
  const first = ym(I[I.length - 1].month);
  const years = [...new Set(I.map((x) => ym(x.month)[0]).concat(next[0]))].sort((a, b) => a - b);
  const two = (n) => String(n).padStart(2, "0");
  const pct = (k) => ((k + 0.5) / 12) * 100;
  // The record (Goldy, 2026-12-21: "spice up the Publishing record"): a timeline track per year.
  // Published months are glowing nodes labelled with their Brief number, the lit line runs from Brief 1 to the latest,
  // and next month's slot pulses until it is published.
  function drawRec(cur) {
    rec.innerHTML = `<div class="lab"><span>Publishing record</span><span><b>${I.length}</b> ${I.length === 1 ? "Brief" : "Briefs"}<em> · next ${M[next[1]]} ${next[0]}</em></span></div>` +
      years.map((y) => {
        const a = y === first[0] ? first[1] : y > first[0] ? 0 : null;
        const litEnd = y === last[0] ? last[1] : y < last[0] ? 11 : null;
        const lit = a != null && litEnd != null && litEnd >= a ? `<span class="lit" style="left:${y === first[0] ? pct(a) : 0}%;width:${(y < last[0] ? 100 : pct(litEnd)) - (y === first[0] ? pct(a) : 0)}%"></span>` : "";
        const dash = y === next[0] ? `<span class="due" style="left:${y === last[0] ? pct(last[1]) : 0}%;width:${pct(next[1]) - (y === last[0] ? pct(last[1]) : 0)}%"></span>` : "";
        return `<div class="yrow"><span class="y">${y}</span><div class="yr"><span class="trk"></span>${lit}${dash}${M.map((m, k) => {
          const key = `${y}-${two(k + 1)}`, x = byKey.get(key), nx = y === next[0] && k === next[1];
          if (x) return `<button type="button" class="m pub${key === cur ? " on" : ""}" data-k="${key}" aria-label="Brief ${x.issue}, ${MF[k]} ${y}"${key === cur ? ' aria-current="true"' : ""}><b>B${x.issue}</b><i></i><span>${m}</span></button>`;
          return `<span class="m${nx ? " nx" : ""}"${nx ? ` title="Next Brief: ${MF[k]} ${y}"` : ""} aria-hidden="true"><b>${nx ? "Next" : ""}</b><i></i><span>${m}</span></span>`;
        }).join("")}</div></div>`;
      }).join("");
  }
  function open(key) {
    const x = byKey.get(key) || I[0], [y, mo] = ym(x.month);
    drawRec(x.month);
    const MS = ["JAN.", "FEB.", "MAR.", "APR.", "MAY", "JUN.", "JUL.", "AUG.", "SEP.", "OCT.", "NOV.", "DEC."];
    const stamp = `<span class="mb-stamp">${MS[mo]} ${String(y).slice(2)}</span>`;
    art.dataset.cv = (location.search.match(/[?&]cover=([abc])/) || [])[1] || "c";
    art.innerHTML = `<header class="mb-mast">${x.cover ? `<figure class="mb-cover"><img src="${esc(x.cover)}" alt="" width="1280" height="720">${stamp}</figure>` : ""}<div class="mb-tt"><h3 class="mb-mo">Brief ${x.issue}</h3>
      <div class="meta"><span>Published ${day(x.published)}</span></div></div></header><div class="mb-body"></div>`;
    const body = art.querySelector(".mb-body");
    fetch(x.file, { cache: "no-cache" }).then((r) => { if (!r.ok) throw 0; return r.text(); })
      .then((src) => { body.innerHTML = md(src); })
      .catch(() => { body.innerHTML = `<p class="note">This Brief could not be loaded. Try again in a moment.</p>`; });
  }
  rec.addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (b) open(b.dataset.k); });
  open(I[0].month);
})();
