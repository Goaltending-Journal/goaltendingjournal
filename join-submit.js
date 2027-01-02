/* Join form (join.html and about.html#sign-up), Unsubscribe button (unsubscribe.html) and Contact form (about.html#contact) -> the private GRP Google Sheet, through an Apps Script web app.
   ENDPOINT is that web app's URL (it ends in /exec). It is not a secret. */
(function () {
  const ENDPOINT = "https://script.google.com/macros/s/AKfycbyqFNNdja7caGS2RfZEq7BG3YZuu5VEaWabJatW25zLhJOvhdnhh-8HD6jIpmPtzbZYBg/exec";
  // About has both the sign-up form and the contact form, so each form is wired on its own
  for (const id of ["join", "contact-form", "unsub"]) { const f = document.getElementById(id); if (f) wire(f); }
  function wire(form) {
  const join = form.id === "join", contact = form.id === "contact-form";
  const done = form.parentElement.querySelector("#done, .done") || document.getElementById("done"), err = form.querySelector(".err") || document.getElementById("join-err");
  const btn = form.querySelector('button[type="submit"]'), word = btn.querySelector("span"), idle = word.textContent;
  // From GoalieZone's Settings: the same sign-up, marked in the Sheet's Source column so alerts can go to these people first
  const alerts = join && new URLSearchParams(location.search).get("for") === "goaliezone-alerts";
  if (alerts && document.getElementById("join-alerts")) document.getElementById("join-alerts").hidden = false;
  const busy = (on) => { btn.disabled = on; word.textContent = on ? (join ? "Joining" : contact ? "Sending" : "Unsubscribing") : idle; };
  const say = {
    email: "That email doesn't look right. Check it and try again.",
    name: "Please add your first name and try again.",
    from: "Please check your name, email and message, then try again.",
    token: "This link isn't valid anymore. Reply to any GRP email and we'll take you off the list.",
  };
  // The script quietly drops anything with "website" filled in (a trap for bots). Browsers and password managers can autofill
  // hidden fields too, so the trap only counts when nobody has really clicked or typed in the form.
  let person = false;
  for (const t of ["pointerdown", "keydown"]) form.addEventListener(t, (e) => { if (e.isTrusted) person = true; });
  if (contact) delete say.email;   // only a script without the contact part answers "email" here: show the general message
  function fields() {
    if (contact) {   // from_name and from_email, never first_name and email, so a message can't be saved as a sign-up
      const fd = new FormData(form);
      fd.set("action", "contact"); fd.set("website", person ? "" : fd.get("grp_blank")); fd.delete("grp_blank");
      return fd;
    }
    if (!join) {
      const u = new URLSearchParams(location.search).get("u");
      if (!u) throw new Error("token");
      return { action: "unsubscribe", u };
    }
    const fd = new FormData(form);
    fd.set("brief", form.elements.brief.checked ? "yes" : "no");
    fd.set("website", person ? "" : fd.get("grp_blank")); fd.delete("grp_blank");
    fd.set("source", alerts ? "goaliezone-alerts" : location.pathname.split("/").pop() || "join.html");
    return fd;
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    busy(true); err.textContent = "";
    try {
      // A form-encoded POST is a "simple" request, so the browser sends it without a CORS preflight.
      const res = await fetch(ENDPOINT, { method: "POST", body: new URLSearchParams(fields()) });
      // Only the script's own {ok:true} counts. Google can answer 200 with a sign-in or error page.
      const out = await res.json();
      if (!out.ok) throw new Error(out.error || "failed");
      form.hidden = true; done.hidden = false; done.focus();
    } catch (x) {
      err.textContent = say[x.message] || "Something went wrong. Please try again, or email goldy@goaltendingresearch.com.";
      busy(false);
    }
  });
  }
})();
