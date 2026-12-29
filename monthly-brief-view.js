/* Monthly Journal view in Toolkits (toolkits.html#journal; the Monthly Briefs page until 2026-12-29): the newest months as slanted photo
   panels like About, a one-line publishing record, and the issue's Markdown (monthly-brief/YYYY-MM.md) with each section's title beside its text. */
(function () {
  const box = document.getElementById("journal"), I = window.GRJ_MONTHLY || [];
  if (!box) return;
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MF = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ym = (s) => { const m = String(s).match(/(\d{4})-(\d\d)/); return m ? [+m[1], +m[2] - 1] : null; };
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
      if (/^#\s/.test(l) || /^\*\*(Issue|Brief|Journal)\s/.test(l)) { i++; continue; }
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
      else if (wrapped && /^\*Next (issue|brief|journal)/i.test(txt)) out.push(`<p class="next">${inline(txt.slice(1, -1))}</p>`);
      else out.push(`<p>${inline(txt)}</p>`);
    }
    return out.join("\n");
  }

  // Each h3 and what follows it become one row: title left, text right
  function sections(body) {
    [...body.querySelectorAll(":scope > h3")].forEach((h) => {
      const sec = document.createElement("section"), d = document.createElement("div");
      sec.className = "mb-sec"; h.before(sec);
      while (h.nextSibling && !(h.nextSibling.matches && h.nextSibling.matches("h3, .next"))) d.append(h.nextSibling);
      sec.append(h, d);
    });
  }

  box.innerHTML = `<h2 id="h-monthly" class="sr">Monthly Journal</h2>
    <div class="mb-st" id="mb-st" role="group" aria-label="Choose a month"></div>
    <div class="mb-rec" id="mb-rec"></div>
    <article class="mb-issue" id="mb-issue" aria-live="polite"><div class="mb-body"></div></article>`;
  const strip = document.getElementById("mb-st"), rec = document.getElementById("mb-rec"), art = document.getElementById("mb-issue");
  if (!I.length) { strip.remove(); rec.remove(); art.innerHTML = `<div class="mb-body"><p class="note">The first Monthly Journal is on its way.</p></div>`; return; }

  const byKey = new Map(I.map((x) => [x.month, x]));
  const num = (s) => { const [y, m] = ym(s); return y * 12 + m; };   // months as one running number
  const key = (n) => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, "0")}`;
  const first = num(I[I.length - 1].month), last = num(I[0].month), next = last + 1;
  const SHOWN = 4;   // newest months in the photo panels; older ones open from the record and take the last place
  let cur = null;

  function drawStrip() {
    const show = I.slice(0, SHOWN), x = byKey.get(cur);
    if (!show.includes(x)) show[show.length - 1] = x;
    const have = [...strip.querySelectorAll("button")].map((b) => b.dataset.k).join();
    if (have !== show.map((b) => b.month).join()) {
      strip.innerHTML = show.map((b) => { const [y, m] = ym(b.month);
        return `<button type="button" data-k="${b.month}" aria-label="Monthly Journal, ${MF[m]} ${y}">${b.cover ? `<img src="${esc(b.cover)}" alt="" style="--x:${esc(b.x || "50%")}">` : ""}<span class="tt"><b>${M[m]}<span>${MF[m].slice(3)}</span></b><small>${y}</small></span></button>`; }).join("")
        + `<div class="nx"><span class="tt"><b>Next</b><small>${MF[next % 12]}</small></span></div>`;
    }
    strip.querySelectorAll("button").forEach((b) => { const on = b.dataset.k === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  }
  // The record: the lit line runs from the first issue to the latest, and next month's slot pulses until it is published
  function drawRec() {
    if (!rec.firstChild) {
      const rows = Math.floor((next - first) / 12) + 1, pct = (k) => ((k + 0.5) / 12) * 100;
      rec.innerHTML = Array.from({ length: rows }, (_, r) => {
        const a = first + r * 12, from = r ? 0 : pct(0), to = last > a + 11 ? 100 : pct(last - a);
        return `<div class="yr"><span class="trk"></span>${last >= a ? `<span class="lit" style="left:${from}%;width:${to - from}%"></span>` : ""}${M.map((_, k) => {
          const n = a + k, x = byKey.get(key(n)), y = Math.floor(n / 12), t = `<i></i><span>${M[n % 12]}<small>${k === 0 || n % 12 === 0 ? y : ""}</small></span>`;
          return x ? `<button type="button" class="m pub" data-k="${key(n)}" aria-label="Monthly Journal, ${MF[n % 12]} ${y}">${t}</button>`
            : `<span class="m${n === next ? " nx" : ""}" aria-hidden="true">${t}</span>`;
        }).join("")}</div>`;
      }).join("");
    }
    rec.querySelectorAll("button").forEach((b) => { const on = b.dataset.k === cur; b.classList.toggle("on", on); on ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"); });
  }
  function open(k) {
    if (k === cur) return;
    cur = k; drawStrip(); drawRec();
    const key = k, body = document.createElement("div"); body.className = "mb-body";
    art.style.minHeight = art.offsetHeight + "px"; art.replaceChildren(body);   // hold the height so the page does not jump
    fetch(byKey.get(k).file, { cache: "no-cache" }).then((r) => { if (!r.ok) throw 0; return r.text(); })
      .then((src) => { if (key !== cur) return; body.innerHTML = md(src); sections(body); })
      .catch(() => { if (key === cur) body.innerHTML = `<p class="note">This issue could not be loaded. Try again in a moment.</p>`; })
      .finally(() => { if (key === cur) art.style.minHeight = ""; });
  }
  const pick = (e) => { const b = e.target.closest("button[data-k]"); if (b) open(b.dataset.k); };
  strip.addEventListener("click", pick); rec.addEventListener("click", pick);
  open(I[0].month);
})();
