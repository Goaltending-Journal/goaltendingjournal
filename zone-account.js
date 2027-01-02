/* GoalieZone accounts (Goldy, 2027-01-01): Sign Up, Sign In, Account and Privacy, drawn from the Design Agent's final screens. The service behind them is accounts/worker.js.
   GoalieZone works in full without an account. Nothing here asks the service anything until someone signs up or in, so a visitor without an account sends it nothing.
   LIVE: true shows the Account button on goaliezone.tv. False hides it again, except in a browser that has opened goaliezone.tv/?accounts.
   Addresses: #sign-up, #sign-in, #account, #privacy, #enter=<token> from the email, and #review=<token>, Goldy's page for the saves members send (zone-highlights.js). */
(() => {
  const LIVE = true, TEST = location.hostname === "localhost", HOME = /^(www\.)?goaliezone\.tv$/.test(location.hostname);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private windows forget */ } } };
  if (new URLSearchParams(location.search).has("accounts")) store.set("goaliezone-accounts", "1");
  if (!TEST && !(HOME && (LIVE || store.get("goaliezone-accounts")))) return;
  const API = TEST ? "http://localhost:8801" : "https://accounts.goaliezone.tv", PAGES = ["sign-up", "sign-in", "account", "privacy"];
  const root = document.getElementById("zone"), box = document.getElementById("znAcc"), btn = document.getElementById("znMe"), play = document.getElementById("znPlay"), $ = (s, e = box) => e.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), Z = () => window.ZONE_MINE, J = window.GRP_JERSEY;
  let me = null, at = "", from = "", draft = { email: "", news: false, journal: false }, asking = false, gone = false, token = "", busy = false, pass = "", list = null; const names = {};
  btn.hidden = false;

  async function ask(method, path, body) {
    let r, b; try { r = await fetch(API + path, { method, credentials: "include", headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) }); b = await r.json(); } catch (e) { throw new Error("failed"); }
    if (!r.ok) throw new Error(b.error || "failed"); return b;
  }
  const SAY = { email: "That email doesn't look right. Check it and try again.", slow: "That's a lot of tries. Wait a minute, then try again.", busy: "We can't send more emails right now. Please try again later.", link: "That link doesn't work here. Use the full link to one video on NHL.com, YouTube, X, Instagram or TikTok.", enough: "That's five today. Send more tomorrow.", full: "We have a lot of saves to look at right now. Please try again tomorrow.", paused: "Sending saves is paused on your account.", "signed-out": "Sign in to send a save." }, say = (e) => SAY[e.message] || "Something went wrong. Please try again.";

  /* ---------- the jersey: your name and number, and as a square picture to use anywhere ---------- */
  const worn = () => (me ? me.jersey || me.team : Z().team()) || "COL";
  const sweater = () => J.jersey(Z().kit(worn()), esc(me ? me.no : "30"), "- " + ((me ? me.name : "Tendy") || " "));
  const keep = (name, file) => { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); };
  async function pfp(pic) {
    const from_ = pic.querySelector("svg"), s = from_.cloneNode(true), old = from_.querySelectorAll("text"), font = document.querySelector('link[href*="zone.css"]').href.replace(/zone\.css.*/, "fonts/goaliezone-narrow-700-latin.woff2");
    s.setAttribute("xmlns", "http://www.w3.org/2000/svg"); s.setAttribute("width", 840); s.setAttribute("height", 840 * 47 / 64);
    s.querySelectorAll("text").forEach((x, i) => { const c = getComputedStyle(old[i]); for (const k of ["font-family", "font-weight", "font-size", "letter-spacing", "stroke-width", "paint-order", "stroke-linejoin", "fill", "stroke"]) x.style.setProperty(k, c.getPropertyValue(k)); });
    s.querySelectorAll(".ol").forEach((x) => x.setAttribute("style", "fill:none;stroke:#ffffff66;stroke-width:.6"));
    const data = await fetch(font).then((r) => r.blob()).then((b) => new Promise((k) => { const q = new FileReader(); q.onload = () => k(q.result); q.readAsDataURL(b); })).catch(() => "data:,");   // a picture can't borrow the page's font, so it carries its own
    const z = document.createElementNS("http://www.w3.org/2000/svg", "style"); z.textContent = `@font-face{font-family:Zone;font-weight:700;src:url(${data});size-adjust:92%}`; s.prepend(z);
    const i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(s)); await i.decode(); await new Promise((k) => setTimeout(k, 120));   // Safari draws the font a moment after the picture
    const c = document.createElement("canvas"); c.width = c.height = 1000; const x = c.getContext("2d"), g = x.createRadialGradient(500, 460, 60, 500, 500, 720);
    g.addColorStop(0, Z().metal(worn())[0]); g.addColorStop(1, "#04080b"); x.fillStyle = "#04080b"; x.fillRect(0, 0, 1000, 1000); x.globalAlpha = .6; x.fillStyle = g; x.fillRect(0, 0, 1000, 1000); x.globalAlpha = 1; x.drawImage(i, 80, 500 - 840 * 47 / 128, 840, 840 * 47 / 64);
    c.toBlob((f) => keep("goaliezone-pfp.png", f));
  }

  /* ---------- the screens ---------- */
  const lk = (to, t) => `<button type="button" class="lk" data-to="${to}">${t}</button>`, err = '<p class="err" role="alert"></p>';
  const boxes = (x) => `<div><label class="c"><input type="checkbox" data-k="news"${x.news ? " checked" : ""}>GoalieZone news</label><label class="c"><input type="checkbox" data-k="journal"${x.journal ? " checked" : ""}>The GRP Monthly Journal</label></div>`;
  const hero = (b) => `<div class="hero">${b}<div class="pic">${sweater()}</div></div>`, field = () => `<label class="f">Email<input type="email" name="email" autocomplete="email" required maxlength="200" placeholder="you@example.com" value="${esc(draft.email)}"></label>`;
  const V = {
    "sign-up": () => hero(`<form novalidate>${gone ? '<p class="done" role="status">Your account has been deleted.</p>' : ""}<h1>Join the GoalieZone for Free!</h1><p class="sub">Create your free Vault to get exclusive frames, a custom jersey PFP, and more!</p>${field()}<div><h2>Email me</h2>${boxes(draft)}</div><div class="ok"><button class="go">Create My Vault</button>${err}<p class="fine">By joining, you confirm you're 13 or older.</p></div><p class="sub">Already have an account? ${lk("sign-in", "Sign In")}</p><p class="fine">One free account covers GoalieZone and The Goaltending Research Project. ${lk("privacy", "Privacy")}</p></form>`),
    "sign-in": () => hero(`<form novalidate><h1>Welcome back</h1><p class="sub">Enter your email and we'll send you a sign-in link.</p>${field()}<button class="go">Send My Link</button>${err}<p class="sub">New here? ${lk("sign-up", "Join for Free")}</p></form>`),
    "check-email": () => hero(`<div class="tx"><h1>Check your email</h1><p class="sub">We sent a sign-in link to<br><b>${esc(draft.email)}</b></p><p class="sub">It works once, for the next 15 minutes.</p><div class="acts"><button type="button" class="go" data-do="again">Send It Again</button>${lk("sign-in", "Use a Different Email")}</div>${err}<p class="fine">Nothing there? Check your spam folder.</p></div>`),
    "old-link": () => hero(`<div class="tx"><h1>That link has expired</h1><p class="sub">Each link works once, for 15 minutes. Your account and your Vault are safe.</p><div class="acts">${draft.email ? `<button type="button" class="go" data-do="again">Send a New Link</button>${lk("sign-in", "Use a Different Email")}` : '<button type="button" class="go" data-to="sign-in">Send a New Link</button>'}</div>${err}</div>`),
    // a link opened in another browser than the one that asked for it waits for a tap, so mail scanners can't use it up and nobody can be signed in to someone else's account unawares
    enter: () => hero(`<div class="tx"><h1>${busy ? "Signing you in" : "You're almost in"}</h1>${busy ? "" : '<div class="acts"><button type="button" class="go" data-do="enter">Open My Vault</button></div>'}${err}</div>`),
    account: () => `<div class="head"><h1>Account</h1><p id="znSaved" role="status"></p></div><div class="acc"><div class="l"><section><div class="two"><label class="f">Display name<input data-k="name" maxlength="14" autocomplete="off" value="${esc(me.name)}"></label><label class="f">Number<input data-k="no" maxlength="2" inputmode="numeric" autocomplete="off" value="${esc(me.no)}"></label></div><p class="fine">${esc(me.email)}</p></section><section><h2>Favorite team</h2><div class="clubs">${Z().clubs.map(([k, n]) => `<button type="button" data-club="${k}" aria-pressed="${k === me.team}" aria-label="${n}" title="${n}" style="--c:${Z().metal(k)[0]}">${k}</button>`).join("")}</div></section></div><div class="r"><section><h2>Favorite jersey</h2><div class="wear"><div class="pic">${sweater()}</div><div class="acts"><button type="button" class="lk" data-do="jersey">Change Jersey</button><button type="button" class="lk" data-do="pfp">Save as PFP</button></div></div></section></div><section><h2>Frame</h2><div class="fr"><div class="own"><canvas data-f="deck" aria-hidden="true"></canvas>Base<small>In Use</small></div><div><canvas data-f="signal" aria-hidden="true"></canvas>Signal<small>Coming Soon</small></div><div><canvas data-f="scopelock" aria-hidden="true"></canvas>Scope<small>Coming Soon</small></div></div></section><section><h2>Email me</h2>${boxes(me)}</section>${asking ? `<div class="end ask"><b>Delete your account?</b><p class="sub">This removes your GoalieZone account and everything saved in it, for good.</p><label class="c"><input type="checkbox" id="znLeave">Remove me from The Goaltending Research Project too</label><div class="acts"><button type="button" class="go" data-do="delete">Delete It</button><button type="button" class="lk" data-do="ask">Keep My Account</button></div>${err}</div>` : `<div class="end"><button type="button" data-do="data">Download My Data</button><button type="button" data-do="out">Sign Out</button><button type="button" data-to="privacy">Privacy</button><button type="button" class="del" data-do="ask">Delete Account</button>${err}</div>`}</div>`,
    review: () => `<div class="head"><h1>Review Saves</h1>${err}</div>${!list ? "" : `<div class="rv">${[["Waiting", list.waiting, 1], ["On GoalieZone", list.shown, 0]].map(([t, l, w]) => `<section><h2>${t}</h2>${l.length ? l.map((x) => { const n = names[x.game] || {}; return `<div class="sv"><p><b>${esc(n[x.goalie] || (names[x.game] ? "Not a goalie in this game" : "Goalie " + x.goalie))}</b><span>${esc(n.game || "Game " + x.game)}</span><span>${esc(x.site)}${x.own ? ", says it's their own video" : ""}</span><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.url.replace(/^https:\/\/(www\.)?/, ""))}</a></p><div class="acts">${w ? `<button type="button" class="go" data-do="show" data-id="${esc(x.id)}">Approve</button>` : ""}<button type="button" class="lk" data-do="hide" data-id="${esc(x.id)}">${w ? "Decline" : "Remove"}</button></div></div>`; }).join("") : `<p class="sub">${w ? "Nothing is waiting." : "No saves yet."}</p>`}</section>`).join("")}</div>`}`,
    privacy: () => `<div class="head"><h1>Privacy</h1></div><div class="pv">${[["What we keep", "Your email, display name and number, favorite team, jersey, frame, Vault, email choices, any saves you send, and when and where you signed up."], ["Where it goes", "Your account covers GoalieZone and The Goaltending Research Project, so both can see your details. We never sell them."], ["Email", "Sign-in links, plus only what you ticked. Every other email has an unsubscribe link, and you can change your choices in Account at any time."], ["Leaving", "Download your data or delete your account whenever you like, from Account. You can leave The Goaltending Research Project at the same time."], ["Age", "You must be 13 or older to have an account."], ["No account needed", "Every game, alert and tool on GoalieZone works without one."]].map(([t, x]) => `<section><h3>${t}</h3><p>${x}</p></section>`).join("")}<p>${lk("back", "Back")}</p></div>`,
  };
  function draw(top) {
    const y = box.scrollTop; box.innerHTML = V[at](); box.scrollTop = top ? 0 : y;
    box.querySelectorAll("canvas[data-f]").forEach((c) => { const m = Z().metal(), own = c.dataset.f === "deck" && m; window.ZONE_ARENA.frame(c, c.dataset.f, 15, 22, c.clientWidth - 30, c.clientHeight - 34, .2, ...(own ? [m[0], m[0], m[1]] : [Z().neutral, Z().neutral])); });
  }
  const address = (h) => history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
  function open(to) {
    if (to === "account" && !me) to = "sign-up"; if (me && (to === "sign-up" || to === "sign-in")) to = "account"; if (to === "back") to = from || (me ? "account" : "sign-up");
    if (to !== at && at !== "privacy") from = at; if (to !== "sign-up") gone = false; asking = false; const was = at; at = to;
    if (!was) { document.getElementById("znAll").click(); root.dispatchEvent(new Event("account")); }   // All Games behind it; the Vault and the toolkits close
    box.hidden = false; root.toggleAttribute("data-play", true); btn.setAttribute("aria-pressed", "true"); address(PAGES.includes(to) ? to : ""); draw(true); if (root.classList.contains("ph")) document.getElementById("znIn").scrollTo({ top: 0 });
  }
  function shut(stay) { if (!at) return; if (PAGES.includes(location.hash.slice(1))) address(""); at = from = ""; asking = gone = false; box.hidden = true; box.innerHTML = ""; btn.setAttribute("aria-pressed", "false"); if (!stay) root.toggleAttribute("data-play", false); }
  const vault = (room) => { shut(true); window.ZONE_VAULT(room); };
  const wrong = (e) => { const p = $(".err"); if (p) p.textContent = say(e); };

  /* ---------- saving: every change goes to the account a moment after it is made ---------- */
  let todo = {}, timer = 0, sending = null; const saved = (t) => { const p = document.getElementById("znSaved"); if (p) p.textContent = t; };
  function save(x) { Object.assign(me, x); Object.assign(todo, x); saved("Saving"); clearTimeout(timer); timer = setTimeout(push, 500); }
  function push() {
    clearTimeout(timer); if (sending) return sending.then(push); if (!me || !Object.keys(todo).length) return Promise.resolve();
    const x = todo; todo = {}; sending = ask("POST", "/me", x).then(() => { sending = null; if (!Object.keys(todo).length) saved("Saved"); }, (e) => { sending = null; if (e.message === "signed-out") return out("sign-in"); todo = { ...x, ...todo }; saved("Not saved yet. Trying again."); timer = setTimeout(push, 5e3); }); return sending;
  }
  addEventListener("pagehide", () => { if (me && Object.keys(todo).length) fetch(API + "/me", { method: "POST", credentials: "include", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(todo) }).catch(() => {}); });
  root.addEventListener("mine", () => {   // a favorite team picked anywhere: here, in Settings or in the Vault
    const t = Z().team() || null; if (me && t !== me.team) { save(me.jersey === me.team || !me.jersey ? { team: t, jersey: t } : { team: t }); if (!play.hidden) window.ZONE_VAULT(); } if (at) { const f = document.activeElement, k = box.contains(f) && f.dataset.club; draw(); if (k) $(`[data-club="${k}"]`).focus(); }
  });

  /* ---------- in and out ---------- */
  const inside = (m) => { me = m; todo = {}; clearTimeout(timer); store.set("goaliezone-in", "1"); store.set("goaliezone-ask", null); btn.title = btn.ariaLabel = "Account"; const t = Z().team(); if (m.team) { if (m.team !== t) Z().choose({ team: m.team }); } else if (t) save({ team: t, jersey: m.jersey || t }); };
  const out = (to) => { me = null; todo = {}; clearTimeout(timer); store.set("goaliezone-in", null); if (at || !play.hidden) open(to); };
  async function send(path) {
    if (busy) return; busy = true; const b = $(".go"); if (b) b.disabled = true;
    try { await ask("POST", path, path === "/join" ? { ...draft, team: Z().team() } : { email: draft.email }); store.set("goaliezone-ask", path); busy = false; if (at === "check-email") { const g = $(".go"); g.disabled = false; g.textContent = "Sent Again"; $(".err").textContent = ""; } else open("check-email"); }
    catch (e) { busy = false; if (b) b.disabled = false; wrong(e); }
  }
  async function enter() {
    if (busy) return; busy = true; draw();
    try { const r = await ask("POST", "/enter", { token }); busy = false; token = ""; inside(r.member); vault("frames"); } catch (e) { busy = false; if (e.message === "old-link") open("old-link"); else { draw(); wrong(e); } }
  }
  async function review() {   // the emailed link is the only key; a name that doesn't match the game's own roster says so
    try { list = await ask("POST", "/review", { token: pass }); } catch (e) { list = null; draw(); $(".err").textContent = e.message === "old-link" ? "This link has expired. The next review email has a new one." : say(e); return; }
    draw(); await Promise.all([...new Set([...list.waiting, ...list.shown].map((x) => x.game))].filter((g) => !names[g]).map(async (g) => { const n = await window.ZONE_HIGHLIGHTS.roster(g).catch(() => null); if (n) names[g] = n; })); if (at === "review") draw();
  }
  const decide = async (b, show) => { await ask("POST", "/review/set", { token: pass, id: b.dataset.id, show }); await review(); };
  const DO = {
    show: (b) => decide(b, true), hide: (b) => decide(b, false),
    again: () => send(store.get("goaliezone-ask") === "/join" ? "/join" : "/sign-in"), enter, pfp: (b) => pfp(b.closest(".wear,.lock").querySelector(".pic")).catch(wrong), jersey: () => vault("jerseys"),
    ask: () => { asking = !asking; draw(); if (asking) { $(".ask").scrollIntoView({ block: "nearest" }); $("#znLeave").focus(); } else $("[data-do=ask]").focus(); },
    data: async (b) => { await push(); const d = await ask("GET", "/me/data"); keep("goaliezone-my-data.json", new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })); b.textContent = "Your File Is Ready"; },
    out: async () => { await push(); await ask("POST", "/sign-out", {}); out("sign-in"); },
    delete: async () => { const grp = $("#znLeave").checked; clearTimeout(timer); todo = {}; if (sending) await sending; await ask("POST", "/delete", { grp }); draft = { email: "", news: false, journal: false }; gone = true; out("sign-up"); },
  };
  for (const e_ of [box, play]) {
    e_.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return; if (b.dataset.to) { open(b.dataset.to); return; } if (b.dataset.jersey) { save({ jersey: b.dataset.jersey }); window.ZONE_VAULT(); play.querySelector(`[data-jersey="${b.dataset.jersey}"]`).focus(); return; }
      if (b.dataset.do && DO[b.dataset.do]) { b.disabled = true; try { await DO[b.dataset.do](b); } catch (x) { if (x.message === "signed-out") return out("sign-in"); wrong(x); } b.disabled = busy; }
    });
  }
  box.addEventListener("input", (e) => {
    const t = e.target, k = t.dataset.k; if (t.name === "email") draft.email = t.value.trim(); if (!k) return; if (k === "no") t.value = t.value.replace(/\D/g, ""); const v = t.type === "checkbox" ? t.checked : t.value;
    if (at === "sign-up") draft[k] = v; else { save({ [k]: v }); if (k === "name" || k === "no") $(".pic").innerHTML = sweater(); }
  });
  box.addEventListener("submit", (e) => { e.preventDefault(); draft.email = $("[name=email]").value.trim(); send(at === "sign-up" ? "/join" : "/sign-in"); });
  // the same buttons that close the Vault close this (zone-games.js)
  root.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || !e.isTrusted || box.contains(b) || play.contains(b)) return; if (b === btn) { if (at) shut(); else open("account"); } else if (at && b.id === "znMini") shut(true); else if (at && (b.dataset.cam || b.dataset.g || b.dataset.p || b.dataset.s || ["znTV", "znReplay", "znCal"].includes(b.id))) shut(); }, true);
  root.addEventListener("tool", () => shut());
  addEventListener("keydown", (e) => { if (e.key === "Escape" && at) { shut(); btn.focus(); } });
  let wait = 0; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(() => { if (at === "account" && !box.contains(document.activeElement)) draw(); }, 150); });
  const go = () => { const h = location.hash.slice(1), t = h.match(/^enter=([0-9a-f]{64})$/), v = h.match(/^review=([0-9a-f]{64})$/); if (v) { pass = v[1]; address(""); open("review"); review(); } else if (t) { token = t[1]; address(""); open("enter"); if (store.get("goaliezone-ask")) enter(); } else if (PAGES.includes(h)) { if (h !== at) open(h); } else if (at && h) shut(); };
  window.ZONE_ACCOUNT = {
    member: () => me, ask, say, join: () => open("sign-up"),
    jerseys: (e) => { e.innerHTML = `<div class="za"><div class="lock"><section><div class="pic">${sweater()}</div><button type="button" class="go" data-do="pfp">Save as PFP</button></section><div class="jer">${Z().clubs.map(([k, n]) => `<button type="button" data-jersey="${k}" aria-pressed="${k === worn()}" aria-label="${n}" title="${n}"><svg class="art" viewBox="0 0 60 47" aria-hidden="true">${J.art(Z().kit(k))}</svg>${k}</button>`).join("")}</div></div></div>`; },
  };
  const start = async () => {
    if (store.get("goaliezone-in") && !/^#enter=/.test(location.hash)) try { const r = await ask("GET", "/me"); if (r.member) inside(r.member); else store.set("goaliezone-in", null); } catch (e) { /* the service is away: GoalieZone carries on without it */ }
    go(); addEventListener("hashchange", go);
  };
  if (window.ZONE_WORDS) start(); else root.addEventListener("words", start, { once: true });
})();
