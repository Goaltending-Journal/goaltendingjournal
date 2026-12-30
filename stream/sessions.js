/* Workshops: edit this list as dates, topics and researchers are set. The Workshops page and the looping stream screen both read it.
   The next session whose day hasn't passed is the one shown; with none, both say the date is to be announced.
   date: "YYYY-MM-DD"; time: e.g. "1:00 PM EST"; topic: the title on screen; researcher: the featured researcher's name ("" until set);
   link: a page about their work (optional); photo: their picture for the camera frame, used with their permission (optional). */
window.GRP_SESSIONS = [
  { date: "2027-01-28", time: "1:00 PM EST", topic: "Welcome to the GRP", researcher: "", link: "", photo: "" },
];
window.GRP_NEXT = window.GRP_SESSIONS.filter((s) => s.date && new Date(s.date + "T23:59:59") >= new Date()).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
window.GRP_WHEN = (s) => s ? new Date(s.date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" }) + (s.time ? ", " + s.time : "") : "Date to be announced";
