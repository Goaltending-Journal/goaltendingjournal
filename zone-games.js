/* NHL GoalieZone Mini Games (Goldy, 2026-12-30): something for goalies to do before the puck drops.
   Concentration Grid: 00 to 99 in a shuffled square, as many as you can tap in order in 60 seconds. The best score stays on this device. */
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
  function open(go) {
    if (go) { document.getElementById("znAll").click(); if (!box.childElementCount) { box.innerHTML = `<div class="pl-t"><h2>Concentration Grid</h2></div><div class="cg"><div class="b"></div><div class="s"><div class="nx"><small></small><b></b></div><div class="tm"><small>Seconds</small><b></b></div><div class="bs"><small>Your best</small><b></b></div><button type="button" class="go"></button></div></div>`; } deal(); }
    else { clearInterval(tick); tick = 0; }
    box.hidden = !go; root.toggleAttribute("data-play", go); mini.setAttribute("aria-pressed", go); if (go) box.scrollIntoView({ block: "nearest" });
  }
  // tapping counts on the way down, so a fast hand never loses one; the keyboard still works through click
  box.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-n]"); if (b && e.button === 0) tap(b); });
  box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.n && !e.detail) tap(b); else if (b.classList.contains("go")) deal(); });
  root.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || box.contains(b) || !e.isTrusted) return; if (b === mini) open(box.hidden); else if (!box.hidden && (b.dataset.cam || b.dataset.g || b.dataset.p || b.dataset.s || b.id === "znTV" || b.id === "znReplay")) open(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) open(false); });
})();
