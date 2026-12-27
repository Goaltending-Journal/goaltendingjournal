/* Join form (join.html) -> the private sign-up Google Sheet, through an Apps Script web app.
   ENDPOINT is that web app's URL (it ends in /exec). It is not a secret. */
(function () {
  const ENDPOINT = "https://script.google.com/macros/s/AKfycbyqFNNdja7caGS2RfZEq7BG3YZuu5VEaWabJatW25zLhJOvhdnhh-8HD6jIpmPtzbZYBg/exec";
  const form = document.getElementById("join"), done = document.getElementById("done"), err = document.getElementById("join-err");
  if (!form) return;
  const btn = form.querySelector('button[type="submit"]'), word = btn.querySelector("span");
  const busy = (on) => { btn.disabled = on; word.textContent = on ? "Joining" : "Join"; };
  const say = {
    email: "That email doesn't look right. Check it and try again.",
    name: "Please add your first name and try again.",
  };
  // The script quietly drops anything with "website" filled in (a trap for bots). Browsers and password managers can autofill
  // hidden fields too, so the trap only counts when nobody has really clicked or typed in the form.
  let person = false;
  for (const t of ["pointerdown", "keydown"]) form.addEventListener(t, (e) => { if (e.isTrusted) person = true; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    busy(true); err.textContent = "";
    const fd = new FormData(form);
    fd.set("brief", form.elements.brief.checked ? "yes" : "no");
    fd.set("website", person ? "" : fd.get("grp_blank")); fd.delete("grp_blank");
    fd.set("source", location.pathname.split("/").pop() || "join.html");
    try {
      // A form-encoded POST is a "simple" request, so the browser sends it without a CORS preflight.
      const res = await fetch(ENDPOINT, { method: "POST", body: new URLSearchParams(fd) });
      // Only the script's own {ok:true} counts. Google can answer 200 with a sign-in or error page.
      const out = await res.json();
      if (!out.ok) throw new Error(out.error || "failed");
      form.hidden = true; done.hidden = false; done.focus();
    } catch (x) {
      err.textContent = say[x.message] || "Something went wrong. Please try again, or email goldy@goaltendingresearch.com.";
      busy(false);
    }
  });
})();
