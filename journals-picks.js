// Hand-kept journal picks and corrections for the Knowledge Base (about.html#resources). Load it right after journals-data.js.
// build_journals_data.py rewrites journals-data.js from the Directory of Open Access Journals (DOAJ) and never touches this file,
// so anything added by hand belongs here. Checked 16 December 2026.

// Corrections to DOAJ rows that are out of date: title -> the fields to change.
const JOURNAL_FIXES = {
  // Moved from Elsevier to Wiley on 1 January 2026 (aana.org); DOAJ still lists Elsevier.
  "Arthroscopy, Sports Medicine, and Rehabilitation": { publisher: "Wiley", url: "https://arthroscopyjournals.onlinelibrary.wiley.com/" },
};

// Open-access journals that fit the GRP but that DOAJ files outside "Sports". Same row format as journals-data.js.
const JOURNALS_ADDED = [
  // DOAJ: no author fee (checked 16 December 2026). The publisher's fee waiver runs to 31 December 2027; check again after that.
  ["Sports Medicine and Health Science", "KeAi Communications Co., Ltd.", false, "https://www.keaipublishing.com/en/journals/sports-medicine-and-health-science/", "CN"],
];

// Subscription journals that have published studies of ice hockey goaltenders. Studies: [short description, year, DOI].
const JOURNALS_GOALIE = [
  { title: "The American Journal of Sports Medicine", publisher: "SAGE", url: "https://journals.sagepub.com/home/ajs", studies: [
    ["Injuries in NHL goaltenders", 2025, "10.1177/03635465251353229"],
    ["Hip impingement in elite goaltenders", 2015, "10.1177/0363546515578251"],
    ["Goalie pads and hip motion", 2015, "10.1177/0363546515588941"]] },
  { title: "Human Movement Science", publisher: "Elsevier", url: "https://www.sciencedirect.com/journal/human-movement-science", studies: [
    ["Where goaltenders look", 2006, "10.1016/j.humov.2006.07.001"]] },
  { title: "Operative Techniques in Sports Medicine", publisher: "Elsevier", url: "https://www.journals.elsevier.com/operative-techniques-in-sports-medicine", studies: [
    ["Hip injuries in goaltenders", 2019, "10.1053/j.otsm.2019.04.005"]] },
  { title: "Psychology of Sport and Exercise", publisher: "Elsevier", url: "https://www.journals.elsevier.com/psychology-of-sport-and-exercise", studies: [
    ["Youth goalies on being benched", 2018, "10.1016/j.psychsport.2018.05.010"]] },
];

// Put the corrections and additions into the DOAJ list, in its A to Z order. A journal DOAJ already lists is not added twice.
(function applyPicks() {
  if (typeof JOURNALS === "undefined") return;
  JOURNALS.forEach((r) => { const f = JOURNAL_FIXES[r[0]]; if (f) { r[1] = f.publisher; r[3] = f.url; } });
  JOURNALS_ADDED.forEach((r) => {
    if (JOURNALS.some((x) => x[0] === r[0])) return;
    const at = JOURNALS.findIndex((x) => x[0] > r[0]);
    JOURNALS.splice(at < 0 ? JOURNALS.length : at, 0, r);
  });
})();