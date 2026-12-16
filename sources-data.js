/* About page "Sources" view (Goldy, 2026-11-29: "tab out the Sources page (GitHub, Journals, GRP Reports)"; layout C, the Source Map).
   Gathered by the Research Agent from this repository and the GRP research folder; drawn by sources-view.js.
   github.groups: each data file, the pages it feeds, and one line on what it holds.
   reports: GRP research reports that are cleared to show. A report with a slug is read at report.html#<slug> from reports/<slug>.md.
   topic: a topic colour where the report sits in one topic; reports that span every topic stay jade.
   Reports Goldy chose to keep private are left out entirely (2026-11-30). */
window.GRJ_SOURCES = {
  "updated": "30 November 2026",
  "github": {
    "repo": "https://github.com/Goaltending-Journal/goaltendingjournal",
    "groups": [
      {
        "group": "Oracles",
        "items": [
          {
            "title": "Evidence Oracle",
            "file": "data.js",
            "feeds": "research.html, index.html",
            "line": "79 verified goalie studies and theses: the GRP evidence base.",
            "updated": "2026-11-29"
          },
          {
            "title": "Coaching Oracle",
            "file": "learning-data.js",
            "feeds": "research.html (Coaching tab)",
            "line": "General Sports, Theory and Book records on skill acquisition and practice design.",
            "updated": "2026-11-24"
          },
          {
            "title": "Coaching evidence",
            "file": "coaching-evidence.js",
            "feeds": "research.html",
            "line": "Coaching Oracle evidence notes.",
            "updated": "2026-11-24"
          },
          {
            "title": "Researcher Oracle",
            "file": "researchers-data.js",
            "feeds": "research.html, index.html",
            "line": "Goalie researchers and their co-author links.",
            "updated": "2026-11-10"
          }
        ]
      },
      {
        "group": "Toolkits",
        "items": [
          {
            "title": "Foundational Studies",
            "file": "foundational.js",
            "feeds": "toolkits.html, goalie-research-101.html",
            "line": "One starting study per research topic.",
            "updated": "2026-11-29"
          },
          {
            "title": "Active Research",
            "file": "research-tracker.js",
            "feeds": "toolkits.html",
            "line": "Labs, federations, events and open gaps; a directory, not evidence.",
            "updated": "2026-11-29"
          }
        ]
      },
      {
        "group": "NHL DataViz",
        "items": [
          {
            "title": "Goalie stats",
            "file": "goalies-data.js",
            "feeds": "goalies.html",
            "line": "Season goalie stats from the NHL API, refreshed daily.",
            "updated": "2026-11-29"
          },
          {
            "title": "Save % uncertainty",
            "file": "goalies-uncertainty-data.js",
            "feeds": "goalies.html",
            "line": "Save % with uncertainty ranges and goals saved vs expected.",
            "updated": "2026-11-29"
          },
          {
            "title": "Impact GSAx",
            "file": "impact-data.js",
            "feeds": "goalies.html",
            "line": "A value view of goals saved, not a better skill measure.",
            "updated": "2026-11-29"
          },
          {
            "title": "Goal map",
            "file": "goal-map-data.js",
            "feeds": "goalies.html",
            "line": "Where goals go in, by net zone.",
            "updated": "2026-11-29"
          },
          {
            "title": "Goalie types",
            "file": "goalie-types-data.js",
            "feeds": "goalies.html",
            "line": "Goalie archetypes from game data.",
            "updated": "2026-11-29"
          },
          {
            "title": "NHL teams",
            "file": "nhl-teams-data.js",
            "feeds": "goalies.html",
            "line": "Team goaltending data.",
            "updated": "2026-11-27"
          },
          {
            "title": "Daily data job",
            "file": ".github/workflows/update-goalie-stats.yml",
            "feeds": "data/",
            "line": "Pulls NHL and Natural Stat Trick data each day and cross-checks them (data/checks/).",
            "updated": ""
          }
        ]
      },
      {
        "group": "Journals",
        "items": [
          {
            "title": "Open-access sports journals",
            "file": "journals-data.js",
            "feeds": "about.html (Sources)",
            "line": "Every DOAJ journal under the subject Sports.",
            "updated": "2026-11-01"
          },
          {
            "title": "Journal picks",
            "file": "journals-picks.js",
            "feeds": "about.html (Sources)",
            "line": "Journals and corrections added by hand, including the goalie studies.",
            "updated": "2026-12-16"
          }
        ]
      },
      {
        "group": "Docs and method",
        "items": [
          {
            "title": "Site README",
            "file": "README.md",
            "feeds": "",
            "line": "How the static site is built and published.",
            "updated": ""
          },
          {
            "title": "Patch Notes",
            "file": "patch-notes.md",
            "feeds": "about.html (Patch Notes)",
            "line": "Version history of the GRP.",
            "updated": ""
          },
          {
            "title": "Save % uncertainty: analysis plan",
            "file": "analysis/save-pct-uncertainty-plan.md",
            "feeds": "",
            "line": "Written before looking at results (15 Oct 2026).",
            "updated": "2026-10-15"
          },
          {
            "title": "Save % uncertainty: results",
            "file": "analysis/save-pct-uncertainty-results.md",
            "feeds": "",
            "line": "What the uncertainty panels found.",
            "updated": "2026-10-15"
          },
          {
            "title": "Illustration style guide",
            "file": "illustrations/STYLE.md",
            "feeds": "",
            "line": "How GRP goalie art is drawn (our own art, no photos or logos).",
            "updated": ""
          }
        ]
      }
    ]
  },
  "reports": [
    {
      "title": "Mapping goaltending science reveals a hip-shaped field",
      "kind": "Report",
      "date": "2026-10-18",
      "words": 4333,
      "notes": 5,
      "line": "The first map of goalie research: what is strong, what is thin, and 11 ranked gaps.",
      "slug": "goalie-research-landscape"
    },
    {
      "title": "Goalie coaches should design problems, not saves",
      "kind": "Report",
      "date": "2026-10-23",
      "words": 7269,
      "notes": 4,
      "line": "The constraints-led approach for goalies: sound backbone, not yet proven better.",
      "slug": "learning-design-cla",
      "topic": "dev"
    },
    {
      "title": "Otte's PoST gives goalie coaches a planning language",
      "kind": "Report",
      "date": "2026-10-23",
      "words": 6178,
      "notes": 2,
      "line": "Fabian Otte's goalkeeper practice design, translated for hockey (an adaptation, untested in hockey).",
      "slug": "otte-practice-design",
      "topic": "dev"
    },
    {
      "title": "Build context into GSAx without adding noise",
      "kind": "Report",
      "date": "2026-10-31",
      "words": 3018,
      "notes": 4,
      "line": "Literature review: which context layers could improve goals saved above expected.",
      "slug": "context-weighted-metric",
      "topic": "stats"
    },
    {
      "title": "Context-weighted goalie metric: first test on NHL data",
      "kind": "GRP analysis",
      "date": "2026-10-31",
      "words": 1531,
      "notes": 0,
      "line": "11 NHL seasons, 816,073 shots: no context layer beat plain GSAx as a skill measure.",
      "slug": "context-weighted-metric-results",
      "topic": "stats"
    },
    {
      "title": "Quiet Eye and Decision Training for goalies",
      "kind": "Report",
      "date": "2026-11-10",
      "words": 10437,
      "notes": 8,
      "line": "What Vickers said, what held up in goalie studies, and what happens before the shot.",
      "slug": "quiet-eye-and-decision-training",
      "topic": "vis"
    },
    {
      "title": "Sports Research 101 for goalie coaches",
      "kind": "Report",
      "date": "2026-11-29",
      "words": 8078,
      "notes": 3,
      "line": "How to read research, and one foundational study per topic. Source of Research 101.",
      "slug": "sports-research-101"
    },
    {
      "title": "Goalie research labs and equipment: who is doing the work now",
      "kind": "Report",
      "date": "2026-11-29",
      "words": 8817,
      "notes": 4,
      "line": "Current labs, governing bodies, equipment makers, federations and analytics events. Source of the Active Research map.",
      "slug": "research-labs-and-equipment"
    },
    {
      "title": "Monthly Research Tracker check",
      "kind": "Dream Loop",
      "date": "2026-12-01",
      "words": null,
      "notes": 0,
      "line": "Each month: new goalie papers per lab, federation and event news, gap updates, link checks. Propose-only.",
      "label": "First check 1 December"
    }
  ]
};
