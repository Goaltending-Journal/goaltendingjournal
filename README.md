# The Goaltending Research Project: site files

A static website: plain HTML and JavaScript that any web host can serve, with nothing to install and no server. It is published by GitHub Pages from the `main` branch.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | The home page: a bold title with a GGR photo, a scrolling topic strip, the nine topics as full-width colour bands (study counts from `data.js`, researcher count from `researchers-data.js`), doors to Toolkits (featured), the Oracles, GRP Briefs, Workshops and NHL Goalie DataViz, and a "Welcome" end. Photos are in `photos/home/` (`oracle-globe.jpg` is a still of the Master Oracle). |
| `research.html` | The Oracles page: the Master Oracle (`constellation.js`), the Evidence Oracle table, the Researcher Network Map and Heatmap, and the Coaching Oracle tab (`coaching-oracle.js`). |
| `toolkits.html` | Toolkits: Start Here, Research 101, Fields of Study, Monthly Journal (`monthly-brief.js`, `monthly-brief-view.js`, `monthly-journal.css`, issues in `monthly-brief/`), Research Map, Practice Design, Tracking Model Guide and Glossary. Base styles in `learn.css`. |
| `briefs.html` | GRP Briefs: our breakdowns of research papers and studies. Styles in `study-feature.css`. |
| `gaze-behaviors.html` | The first GRP Brief, "The Origins of the Quiet Eye in Goaltending" (Panchuk & Vickers 2006). |
| `glove-positioning.html` | Forwards old links to GRP Briefs. |
| `join.html` | Free sign-up form. `join-submit.js` sends it to the private sign-up Google Sheet through an Apps Script web app. |
| `unsubscribe.html` | Opened by the Unsubscribe link in GRP emails (`?u=` member code). Uses `join-submit.js`. |
| `workshops.html` | GRP Workshops: the monthly virtual design sprint, laid out like a live stream. `reviews.html` forwards here. |
| `stream/` | `sessions.js` holds the Workshop dates. `next.html` is the looping "Next Workshop Stream" screen and `overlay.html` the camera overlays; both load in OBS as Browser Sources (1920 x 1080). |
| `conference.html` | Forwards to Workshops, where the Virtual Conference is marked as coming soon. |
| `goalies.html` | The toolkits shown inside GoalieZone (Depth Charts, Goalie Radar with Stats 101, Scoring Maps, Season Oracle). Opened by itself it sends you to goaliezone.tv. |
| `about.html` | About: Welcome to the GRP, Mission & Purpose, ethics, the Patch Notes tab (`patch-notes.md`). |

Shared by every page: `site-nav.css` (top bar and every colour), `theme.js` (light/dark switch), `page-lid.js` (page title plates and night sky), `topics.js` (the nine topics and their colours), and the favicon files.

## Data files

| File | What it holds |
| --- | --- |
| `data.js` | The Evidence Oracle: every study and the "last updated" date. Fields below. |
| `researchers-data.js` | The researcher profiles for the network map and Master Oracle. |
| `learning-data.js`, `coaching-evidence.js`, `research.js` | The Coaching Oracle works and the evidence list that screens them. |
| `journals-data.js` | Open-access sports journals for the Knowledge Base toolkit on Toolkits (`toolkits.html`). Refresh with `python build_journals_data.py`. |
| `journals-picks.js` | Journals and corrections added by hand, kept apart so a refresh never overwrites them: open-access additions, publisher fixes, and subscription journals with goalie studies. |
| `papers/` | PDFs linked from the site. |

## The morning stats run

`.github/workflows/update-goalie-stats.yml` runs once a day, as soon after 08:00 UTC as GitHub starts it (it is asked every hour; `tools/due.py` lets one run through), and commits whatever changed. In order:

1. `build_goalies_data.py`: this season's goalie totals from the NHL stats feed into `goalies-data.js`.
2. `fetch_nst.py`: Natural Stat Trick goalie and 5v5 team tables into `data/nst/`; `build_team_defence.py` puts the team rates on NHL Depth Charts (needs the `NST_KEY` secret; credit "Data courtesy of Natural Stat Trick").
3. `build_uncertainty_data.py`: save % ranges into `goalies-uncertainty-data.js` (checks: `python analysis/validate_uncertainty.py`).
4. `check_sources.py`: NHL feed vs Natural Stat Trick, into `data/checks/`.
5. `build_goal_map.py`: every shot on goal into `goal-map-data.js` (cache in `data/goal-map/`).
6. `build_impact.py`: Impact GSAx into `impact-data.js` (`data/impact/`). Its expected goals model, `data/impact/xg-trees.json`, also runs on the NHL Goalie Zone (`live-read.js`; check: `python test_live_read.py`; training: `analysis/live-xg/train.py`).
7. `build_goalie_starts.py`: who started each game into `data/starts/`, for the Workload Tracker (`build_workload.py`).

`build_goalie_firsts.py` lists goalies with no NHL game or start yet, for the GoalieZone alerts (`goalie-alerts.js`; check: `node test_goalie_alerts.js`).

The DataViz page reads these with `goalies-advanced.js`, `goal-map-3d.js`, `impact-panel.js`, `nhl-oracle.js` and `nhl-teams-panel.js`. Team colours are in `team-colours.json`.

## How the data is stored

`data.js` holds one record per line. The page reads it, so changing a line changes the site. Fields:

| Field | Meaning |
| --- | --- |
| `i` | A unique number. Use the next unused one for a new record. |
| `y` | Year as a number, or `null` if unknown. Used for sorting and the decade chart. |
| `yl` | Year as shown on the page, for example `"2026"`, `"2024 (online)"` or `"c. 2019"`. |
| `t` | Title. |
| `a` | Authors as shown, for example `"Keshen et al."`. Empty `""` if unknown. |
| `j` | Journal, volume(issue): pages. |
| `doi` | DOI without the `https://doi.org/` part, or `null`. |
| `pmid` | PubMed ID as text, or `null`. |
| `link` | Web address for items with no DOI or PubMed ID, such as theses. Otherwise `null`. |
| `sc` | `"goaltending"` or `"hockey-wide"`. |
| `qe` | `true` if it is a Quiet Eye study. These are tagged Quiet Eye in the Goaltending Research table. |
| `tp` | Topic tags, from: `hip`, `inj`, `eq`, `vis`, `phy`, `bio`, `psy`. |
| `nt` | A short note shown as a tag, such as `"in Finnish"`. Otherwise `""`. |
| `sn`, `nodoi` | Optional notes that are not shown on the page. |

A title links to its DOI if there is one, then to `link`, then to PubMed.

The page works out the record count, the "last updated" date and the Records by year chart from this file, so you only edit `data.js`.

To add or fix a record, open `data.js` in a plain text editor, copy a line, change the values, keep the comma at the end, and update `UPDATED` near the top. If the page shows no studies after an edit, there is a typo; press F12 and open Console to find the line.

## Preview on your computer

In this folder run `python -m http.server` and open http://localhost:8000.
