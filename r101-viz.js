/* Research 101 visualizers (Goldy, 2026-12-10: "find ways to include some images or maybe even some animated visualizers that
   break up the text"). Three pieces in Lesson 1, all drawn in SVG with the site tokens:
   1. Fields of sports science: six fields orbit one core; tap a field for what it studies and a goalie question it could ask.
   2. The research loop: six steps on a ring; a puck carries the work around and the last step feeds the first.
   3. Study design lab: two dozen dots act out each design, from a case study to a meta-analysis.
   Each one waits until it is on screen, and holds still when the reader prefers reduced motion. */
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const onScreen = (node, cb) => {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver(([e]) => cb(e.isIntersecting), { threshold: 0.2 }).observe(node);
  };
  const press = (node, fn) => { node.addEventListener("click", fn); node.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } }); };

  /* 1. Fields of sports science */
  (function fields() {
    const svg = document.getElementById("fields-svg"), read = document.getElementById("fields-read");
    if (!svg) return;
    const F = [
      { n: "Physiology", c: "--t-phy", d: "How the body produces energy and adapts to training.", q: "How hard is a goalie working during a long stretch of shots?" },
      { n: "Biomechanics", c: "--t-bio", d: "How the body moves.", q: "How do the hips and knees move in a butterfly drop?" },
      { n: "Psychology", c: "--t-psy", d: "How athletes think, focus and learn.", q: "How does a goalie refocus after a goal against?" },
      { n: "Motor learning", c: "--t-dev", d: "How skills are learned and refined through practice.", q: "Which drills carry over to reading real shots in games?" },
      { n: "Nutrition", c: "--t-eq", d: "How food and drink fuel training and recovery.", q: "What should a goalie eat and drink before a doubleheader?" },
      { n: "Sports medicine", c: "--t-inj", d: "How injuries and illness are prevented and treated.", q: "How can hip problems be spotted early?" },
    ];
    const C = [180, 150], RX = 128, RY = 104;
    el("ellipse", { class: "f-orbit", cx: C[0], cy: C[1], rx: RX, ry: RY }, svg);
    const links = el("g", {}, svg);
    const core = el("g", { class: "f-core" }, svg);
    el("circle", { cx: C[0], cy: C[1], r: 44 }, core);
    el("text", { x: C[0], y: C[1] - 3 }, core).textContent = "Sports";
    el("text", { x: C[0], y: C[1] + 13 }, core).textContent = "science";
    const nodes = F.map((f, i) => {
      const g = el("g", { class: "f-node", tabindex: "0", role: "button", "aria-label": f.n, style: `--c: var(${f.c})` }, svg);
      el("circle", { class: "halo", r: 26 }, g);
      el("circle", { class: "o", r: 19 }, g);
      const t = el("text", { y: 36 }, g); t.textContent = f.n;
      const line = el("line", { class: "f-link", style: `--c: var(${f.c})` }, links);
      const spark = el("circle", { class: "f-spark", r: 2.6, style: `--c: var(${f.c})` }, links);
      press(g, () => pick(i, true));
      return { g, line, spark, i };
    });
    let cur = 0, rot = 0, run = false, hold = false, last = 0, user = false, nextAuto = 0;
    function pick(i, byUser) {
      cur = i; if (byUser) user = true;
      const f = F[i];
      nodes.forEach((n) => n.g.classList.toggle("on", n.i === i));
      read.style.setProperty("--c", `var(${f.c})`);
      read.innerHTML = `<small>Field ${i + 1} of ${F.length}</small><b>${esc(f.n)}</b><p>${esc(f.d)}</p><p class="q"><i>A goalie question</i>${esc(f.q)}</p>`;
    }
    function draw(t) {
      nodes.forEach((n) => {
        const a = rot + (n.i / F.length) * Math.PI * 2 - Math.PI / 2;
        const x = C[0] + Math.cos(a) * RX, y = C[1] + Math.sin(a) * RY;
        n.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        const on = n.i === cur;
        n.line.setAttribute("x1", C[0]); n.line.setAttribute("y1", C[1]); n.line.setAttribute("x2", x.toFixed(1)); n.line.setAttribute("y2", y.toFixed(1));
        n.line.style.opacity = on ? 0.7 : 0.12;
        const p = ((t / 1600) + n.i / F.length) % 1, k = on ? p : 0;
        n.spark.setAttribute("cx", (C[0] + (x - C[0]) * k).toFixed(1)); n.spark.setAttribute("cy", (C[1] + (y - C[1]) * k).toFixed(1));
        n.spark.style.opacity = on ? 1 - p * 0.6 : 0;
      });
    }
    function tick(t) {
      if (!run) return;
      const dt = last ? Math.min(64, t - last) : 0; last = t;
      if (!hold) rot += dt * 0.00009;
      if (!user && t > nextAuto) { if (nextAuto) pick((cur + 1) % F.length); nextAuto = t + 3800; }
      draw(t); requestAnimationFrame(tick);
    }
    svg.addEventListener("pointerenter", () => { hold = true; });
    svg.addEventListener("pointerleave", () => { hold = false; });
    svg.addEventListener("focusin", () => { hold = true; user = true; });
    pick(0); draw(0);
    if (reduce) return;
    onScreen(svg, (vis) => { if (vis && !run) { run = true; last = 0; requestAnimationFrame(tick); } else if (!vis) run = false; });
  })();

  /* 2. The research loop */
  (function cycle() {
    const svg = document.getElementById("cycle-svg"), read = document.getElementById("cycle-read");
    if (!svg) return;
    const S = [
      ["Ask a question", "Ask", "A clear, specific question about a group of athletes."],
      ["Pick a design", "Design", "One that fits the question, the athletes and the time available."],
      ["Collect data", "Collect", "Measure, test, film, survey or track athletes as planned."],
      ["Analyze", "Analyze", "Use statistics to see what the data show and how sure we can be."],
      ["Peer review", "Review", "Outside experts check the work before it is published."],
      ["Publish and repeat", "Publish", "Others read it, test it again and build on it."],
    ];
    const C = 160, R = 112, ang = (i) => (i / S.length) * Math.PI * 2 - Math.PI / 2;
    el("circle", { class: "c-ring", cx: C, cy: C, r: R }, svg);
    const trail = el("path", { class: "c-trail" }, svg);
    const mid = el("g", { class: "c-mid" }, svg);
    const tStep = el("text", { x: C, y: C - 30 }, mid); tStep.textContent = "Step";
    const tBig = el("text", { class: "big", x: C, y: C + 30 }, mid);
    const puck = el("circle", { class: "c-puck", r: 6 }, svg);
    const nodes = S.map((s, i) => {
      const a = ang(i), x = C + Math.cos(a) * R, y = C + Math.sin(a) * R;
      const g = el("g", { class: "c-node", tabindex: "0", role: "button", "aria-label": `Step ${i + 1}: ${s[0]}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, svg);
      el("circle", { r: 17 }, g);
      el("text", { class: "n" }, g).textContent = i + 1;
      const lx = Math.cos(a) * 30, ly = Math.sin(a) * 30;
      const lbl = el("text", { class: "lbl", x: lx.toFixed(1), y: (ly + (Math.abs(Math.sin(a)) > 0.9 ? (Math.sin(a) > 0 ? 6 : -6) : 0)).toFixed(1) }, g);
      lbl.textContent = s[1]; lbl.style.textAnchor = Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle";
      press(g, () => { user = true; go(i); });
      return g;
    });
    let cur = 0, run = false, user = false, from = 0, t0 = 0;
    const arc = (a0, a1) => { const x0 = C + Math.cos(a0) * R, y0 = C + Math.sin(a0) * R, x1 = C + Math.cos(a1) * R, y1 = C + Math.sin(a1) * R; return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
    function show(i) {
      nodes.forEach((g, k) => { g.classList.toggle("on", k === i); g.classList.toggle("done", k < i); });
      tBig.textContent = i + 1;
      trail.setAttribute("d", i ? arc(ang(0), ang(i)) : "");
      read.innerHTML = `<small>Step ${i + 1} of ${S.length}</small><b>${esc(S[i][0])}</b><p>${esc(S[i][2])}</p>${i === S.length - 1 ? '<p class="n-of">…and the answer raises the next question.</p>' : ""}`;
      const a = ang(i); puck.setAttribute("cx", (C + Math.cos(a) * R).toFixed(1)); puck.setAttribute("cy", (C + Math.sin(a) * R).toFixed(1));
    }
    function go(i) { cur = i; from = i; t0 = 0; show(i); }
    const HOLD = 2600, MOVE = 900;
    function tick(t) {
      if (!run) return;
      if (!t0) t0 = t;
      const e = t - t0;
      if (!user && e > HOLD) {
        const k = Math.min(1, (e - HOLD) / MOVE), next = (from + 1) % S.length;
        const a0 = ang(from), a1 = next ? ang(next) : ang(S.length), ez = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, a = a0 + (a1 - a0) * ez;
        puck.setAttribute("cx", (C + Math.cos(a) * R).toFixed(1)); puck.setAttribute("cy", (C + Math.sin(a) * R).toFixed(1));
        if (from === S.length - 1) trail.style.opacity = String(1 - k);
        if (k >= 1) { trail.style.opacity = ""; go(next); }
      }
      requestAnimationFrame(tick);
    }
    show(0);
    if (reduce) return;
    onScreen(svg, (vis) => { if (vis && !run) { run = true; t0 = 0; requestAnimationFrame(tick); } else if (!vis) run = false; });
  })();

  /* 3. Study design lab */
  (function lab() {
    const svg = document.getElementById("lab-svg"), tabs = document.getElementById("lab-tabs"), read = document.getElementById("lab-read"), play = document.getElementById("lab-play");
    if (!svg) return;
    const W = 520, H = 230, N = 24;
    const D = [
      { id: "case", fam: "Observational", n: "Case study", t: "Researchers watch <b>one athlete</b> closely, often over many sessions." },
      { id: "cross", fam: "Observational", n: "Cross-sectional", t: "A <b>snapshot</b> of many athletes at one moment." },
      { id: "cohort", fam: "Observational", n: "Cohort", t: "Follows a group <b>forward over time</b> to see what happens to whom." },
      { id: "rct", fam: "Experimental", n: "Randomized trial", t: "Researchers change something, such as a training method, and compare it with a group that didn't get it. In a <b>randomized controlled trial</b>, chance decides who gets which." },
      { id: "sr", fam: "Combining studies", n: "Systematic review", t: "Gathers <b>every study</b> on one question, using a search anyone could repeat." },
      { id: "meta", fam: "Combining studies", n: "Meta-analysis", t: "Pools the numbers from those studies into <b>one overall estimate</b>. (The numbers drawn here are an illustration, not real data.)" },
    ];
    const fams = {};
    D.forEach((d, i) => {
      if (!fams[d.fam]) { const f = document.createElement("div"); f.className = "fam"; f.innerHTML = `<span>${d.fam}</span>`; tabs.appendChild(f); fams[d.fam] = f; }
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.textContent = d.n; b.dataset.i = i;
      b.addEventListener("click", () => scene(i)); fams[d.fam].appendChild(b); d.btn = b;
    });
    const fx = el("g", {}, svg), dotsG = el("g", {}, svg);
    const dots = Array.from({ length: N }, () => el("circle", { class: "d", r: 7 }, dotsG));
    dots.forEach((d) => { d.style.opacity = 0; });
    const place = (d, x, y, s = 1, o = 1) => { d.style.transform = `translate(${x}px, ${y}px) scale(${s})`; d.style.opacity = o; };
    const grid = (cols, x0, y0, gx, gy) => (i) => [x0 + (i % cols) * gx, y0 + Math.floor(i / cols) * gy];
    let timers = [], cur = 0, started = false;
    const later = (ms, fn) => timers.push(setTimeout(fn, reduce ? 0 : ms));
    const label = (x, y, txt, cls = "tx c") => { const t = el("text", { class: cls, x, y }, fx); t.textContent = txt; return t; };
    const fade = (n, ms) => { n.classList.add("fade"); later(ms, () => n.classList.add("in")); return n; };
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    const S = {
      case() {
        const g = grid(8, 120, 50, 40, 40);
        dots.forEach((d, i) => { const [x, y] = g(i); place(d, x, y, 1, 0.12); });
        later(200, () => { place(dots[11], 260, 112, 2.2, 1); dots[11].classList.add("a"); });
        fade(el("circle", { class: "ring", cx: 260, cy: 112, r: 34 }, fx), 900);
        fade(label(260, 196, "One athlete, studied in depth"), 1100);
      },
      cross() {
        const g = grid(8, 120, 60, 40, 44);
        dots.forEach((d, i) => { const [x, y] = g(i); place(d, x, y); });
        const scan = el("rect", { class: "scan", x: 0, y: 30, width: 22, height: 150 }, fx);
        scan.style.transform = "translateX(90px)"; scan.style.transition = reduce ? "none" : "transform 1.8s linear";
        later(300, () => { scan.style.transform = "translateX(410px)"; });
        dots.forEach((d, i) => later(300 + ((i % 8) / 8) * 1800 + 120, () => d.classList.add("lit")));
        fade(label(260, 212, "Many athletes · one moment"), 2200);
      },
      cohort() {
        const g0 = grid(4, 40, 46, 26, 26), g1 = grid(4, 380, 46, 26, 26);
        dots.forEach((d, i) => { const [x, y] = g0(i); place(d, x, y); el("circle", { class: "ghost", cx: x, cy: y, r: 7 }, fx); });
        el("path", { class: "ax", d: "M40 205 H470 M462 199 L470 205 L462 211" }, fx);
        label(40, 222, "Start", "tx"); label(470, 222, "Later", "tx r");
        later(500, () => { dots.forEach((d, i) => { const [x, y] = g1(i); d.style.transition = reduce ? "none" : `transform 2.6s cubic-bezier(.4,0,.2,1) ${(i % 4) * 0.05}s, fill .5s`; place(d, x, y); }); });
        [2, 7, 13, 18, 21].forEach((k, j) => later(1600 + j * 220, () => dots[k].classList.add("b")));
        fade(label(260, 30, "The same group, followed forward"), 3000);
      },
      rct() {
        const order = shuffle([...Array(N).keys()]);
        dots.forEach((d, i) => place(d, 60 + Math.random() * 120, 50 + Math.random() * 130));
        label(120, 212, "Volunteers");
        later(900, () => order.forEach((k, j) => {
          const top = j < N / 2, c = j % (N / 2);
          later(j * 60, () => { place(dots[k], 250 + (c % 6) * 26, (top ? 52 : 140) + Math.floor(c / 6) * 26); dots[k].classList.add(top ? "a" : "x"); });
        }));
        fade(label(250, 30, "New drill", "tx"), 1300); fade(label(250, 210, "Usual practice", "tx"), 1300);
        const br = fade(el("path", { class: "ax", d: "M420 60 H436 V168 H420" }, fx), 2900);
        fade(label(470, 118, "Compare"), 3100);
        fade(label(205, 118, "Chance", "tx r"), 900);
        return br;
      },
      sr() {
        dots.forEach((d, i) => place(d, 260, 115, 0.2, 0));
        const cards = Array.from({ length: 8 }, (_, i) => {
          const g = el("g", {}, fx), r = el("rect", { class: "scard", width: 70, height: 48 }, g);
          el("line", { class: "card-l", x1: 10, y1: 16, x2: 56, y2: 16 }, g); el("line", { class: "card-l", x1: 10, y1: 26, x2: 48, y2: 26 }, g); el("line", { class: "card-l", x1: 10, y1: 36, x2: 40, y2: 36 }, g);
          g.style.transition = reduce ? "none" : "transform 1s cubic-bezier(.2,.7,.2,1)";
          g.style.transform = `translate(${20 + Math.random() * 430}px, ${10 + Math.random() * 150}px) rotate(${(Math.random() - 0.5) * 40}deg)`;
          later(500 + i * 180, () => { g.style.transform = `translate(${225 + i * 2}px, ${92 - i * 4}px) rotate(${(i - 4) * 1.5}deg)`; });
          return r;
        });
        fade(label(260, 196, "Every study on one question"), 2200);
        return cards;
      },
      meta() {
        dots.forEach((d) => place(d, 260, 115, 0.2, 0));
        const x0 = 300, sc = 90;
        el("line", { class: "zero", x1: x0, y1: 24, x2: x0, y2: 200 }, fx);
        label(x0, 218, "No effect");
        const rows = [[0.55, 0.45], [0.2, 0.6], [0.8, 0.5], [0.35, 0.35], [0.65, 0.55], [0.4, 0.3]];
        rows.forEach(([m, w], i) => {
          const y = 36 + i * 24, g = fade(el("g", {}, fx), 300 + i * 260);
          el("line", { class: "ci", x1: x0 + (m - w) * sc, y1: y, x2: x0 + (m + w) * sc, y2: y }, g);
          el("rect", { class: "est", x: x0 + m * sc - 4, y: y - 4, width: 8, height: 8 }, g);
          const t = el("text", { class: "tx", x: 60, y: y + 4 }, g); t.textContent = `Study ${i + 1}`;
        });
        const pooled = 0.5, y = 36 + 6 * 24 + 6;
        fade(el("path", { class: "dia", d: `M${x0 + (pooled - 0.17) * sc} ${y} L${x0 + pooled * sc} ${y - 8} L${x0 + (pooled + 0.17) * sc} ${y} L${x0 + pooled * sc} ${y + 8}Z` }, fx), 2100);
        fade(label(60, y + 4, "Pooled", "tx"), 2100);
      },
    };
    function scene(i) {
      timers.forEach(clearTimeout); timers = [];
      cur = i; const d = D[i];
      D.forEach((x, k) => x.btn.setAttribute("aria-selected", String(k === i)));
      fx.replaceChildren();
      dots.forEach((n) => { n.setAttribute("class", "d"); n.style.transition = ""; });
      read.innerHTML = `<b>${d.n}.</b> ${d.t}`;
      S[d.id]();
    }
    play.addEventListener("click", () => scene(cur));
    D.forEach((d) => d.btn.setAttribute("aria-selected", "false"));
    read.innerHTML = `<b>${D[0].n}.</b> ${D[0].t}`;
    onScreen(svg, (vis) => { if (vis && !started) { started = true; scene(cur); } });
  })();
})();
