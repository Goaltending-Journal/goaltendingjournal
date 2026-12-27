"""Build nhl-teams-data.js for the NHL Teams view on goalies.html (Goldy, 2026-11-26).

Reads the NHL team goaltending depth chart from the project's research folder (research/nhl-goaltending-departments/
depth-chart.csv, built from the NHL feed: roster and prospect lists) and keeps only public feed facts: club, level, rank,
name, catches, birth year, draft and where the goalie plays now. No agents or contracts (still being verified).
NHL-level goalies are not taken from this file: the page lists them live from goalies-data.js.

Depth Charts round (Goldy, 2026-11-27): also reads the same folder's team-defence.csv (Natural Stat Trick 5v5 team rates
against), and data/depth/goalie-coaches.csv (every club's goaltending staff in Goldy's four roles, from Goldy's sheet).

    python build_nhl_teams.py path/to/depth-chart.csv path/to/team-defence.csv

Goldy's depth sheets (2026-12-21): data/depth/*-sheet.csv hold the clubs Goldy filled in by hand (working sheet), one
division at a time, with contracts and agents from Goldy's own research. For those clubs the sheet replaces the feed rows: EBUG, AHL, ECHL and prospects. A row is shown
only with a source: a 2026-27 team roster or stats page (checked date), the NHL feed's draft/prospect list, or Goldy.
"""
import csv, glob, json, os, sys

from build_team_defence import team_defence

DIVISIONS = [
    ("Atlantic", "Eastern", ["BOS", "BUF", "DET", "FLA", "MTL", "OTT", "TBL", "TOR"]),
    ("Metropolitan", "Eastern", ["CAR", "CBJ", "NJD", "NYI", "NYR", "PHI", "PIT", "WSH"]),
    ("Central", "Western", ["CHI", "COL", "DAL", "MIN", "NSH", "STL", "UTA", "WPG"]),
    ("Pacific", "Western", ["ANA", "CGY", "EDM", "LAK", "SEA", "SJS", "VAN", "VGK"]),
]
LEVELS = ["AHL", "ECHL", "Prospects"]

src = sys.argv[1]
def_src = (sys.argv[2:3] + [None])[0]
SEASON = "2026-27"
CLUBS = {t for _, _, ts in DIVISIONS for t in ts}   # drops old Arizona rows (the rights moved to Utah)
rows = [r for r in csv.DictReader(open(src, encoding="utf-8")) if r["level"] in LEVELS and r["club"] in CLUBS]
as_of = max(r["as_of"] for r in rows)
depth = {}
for r in sorted(rows, key=lambda r: (r["club"], LEVELS.index(r["level"]), int(r["rank"] or 99))):
    draft = f'{r["draft_year"]} · Rd {r["draft_round"]} · #{r["draft_overall"]}' if r["draft_year"] else ""
    depth.setdefault(r["club"], []).append({
        "id": int(r["player_id"]) if r["player_id"] else None, "name": r["name"], "level": r["level"],
        "born": r["birth_date"][:4], "catches": r["catches"], "draft": draft,
        "now": f'{r["team_now"]} ({r["league_now"]})' if r["team_now"] else r["league_now"],
    })
# Goldy's hand-filled clubs replace the feed rows
sheet, deals = {}, {}
for path in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "*-sheet.csv"))):
    for r in csv.DictReader(open(path, encoding="utf-8")):
        if r["club"] in CLUBS and r["source"]:
            if r.get("cap_hit") or r.get("agent") or r.get("agency"):   # Goldy's own research (2026-12-21)
                deals[r["name"]] = {k: v for k, v in (("cap", int(r["cap_hit"]) if r["cap_hit"] else None), ("ends", r["contract_ends"]),
                                                       ("agent", r["agent"]), ("agency", r["agency"])) if v}
            if r["level"] != "NHL": sheet.setdefault(r["club"], []).append(r)
# Published contracts for the goalies whose deal Goldy's sheet leaves empty (Goldy, 2026-12-23): each row has a club release or news
# story as its source. The sheet always wins. "next" is a signed extension that starts after the current deal.
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "contracts.csv"), encoding="utf-8") as f:
    for r in csv.DictReader(f):
        deal = deals.setdefault(r["name"], {})
        if r["source"] and not deal.get("cap") and not deal.get("ends"):
            if r["cap_hit"]: deal["cap"] = int(r["cap_hit"])
            if r["contract_ends"]: deal["ends"] = r["contract_ends"]
            deal["src"] = r["source"]
        if r["next_source"]:
            deal["next"] = {"cap": int(r["next_cap_hit"]), "starts": r["next_starts"], "ends": r["next_ends"], "src": r["next_source"]}
for c, rs in sheet.items():
    depth[c] = [{
        "id": int(r["player_id"]) if r["player_id"] else None, "name": r["name"], "level": r["level"], "born": "",
        "catches": r["catches"], "draft": r["draft"],
        "now": "" if r["level"] == "EBUG" else (f'{r["team_now"]} ({r["league_now"]})' if r["team_now"] else r["league_now"]),
        "src": r["source"] if r["source"].startswith("http") else "",
        **({"status": r["status"]} if r.get("status") else {}),   # e.g. out for the season
    } for r in sorted(rs, key=lambda r: (["EBUG"] + LEVELS).index(r["level"]))]
# Emergency backups' pop-ups (Goldy, 2026-12-27): short facts in our own words, a source for each. `path` = stops, newest first: years~team~league~note
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "ebug-profiles.csv"), encoding="utf-8") as f:
    for r in csv.DictReader(f):
        g = next((g for g in depth[r["club"]] if g["level"] == "EBUG" and g["name"] == r["name"]), None)
        if not g:                                       # the club changed its emergency backup: leave the old profile out
            print("No emergency backup named", r["name"], "at", r["club"])
            continue
        g["ebug"] = {k: r[k] for k in ("age", "home", "drafted", "job", "called_on") if r[k]}
        g["ebug"].update(path=[(s.split("~") + ["", ""])[:4] for s in r["path"].split(";") if s], src=r["source"].split(), asOf=r["checked"])
# UFA watch (Goldy, 2026-12-22): goalies on an affiliate's roster with no NHL contract and no prospect rights
ufa_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "ufa-watch.csv")
ufa = [{"name": r["name"], "team": r["team_now"], "league": r["league"], "club": r["affiliate_of"], "src": r["source"]}
       for r in csv.DictReader(open(ufa_path, encoding="utf-8"))] if os.path.exists(ufa_path) else []
ufa.sort(key=lambda u: (["AHL", "ECHL"].index(u["league"]) if u["league"] in ("AHL", "ECHL") else 9, u["name"].split(" ", 1)[-1]))
# AHL and ECHL affiliates per club, shown on the club card
aff_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "affiliates.csv")
affiliates = {r["club"]: {"ahl": r["ahl"], "echl": r["echl"]} for r in csv.DictReader(open(aff_path, encoding="utf-8")) if r["club"] in CLUBS}
# Each club's NHL goalies in Goldy's order. The season stats alone put a traded goalie on his old club (or under "NJD,WPG") and
# leave out an injured goalie with no games
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "nhl-goalies.csv"), encoding="utf-8") as f:
    nhl = {}
    for r in csv.DictReader(f):
        nhl.setdefault(r["club"], []).append({"id": int(r["player_id"]), "name": r["name"], "catches": r["catches"]})
out = {"asOf": as_of, "divisions": [{"name": n, "conf": c, "teams": t} for n, c, t in DIVISIONS], "depth": depth,
       "deals": deals, "nhl": nhl, "ufa": ufa, "affiliates": affiliates, "sheet": {c: max([r["checked"] for r in rs if r["checked"]] or [""]) for c, rs in sheet.items()}}

# Goaltending staff: Goldy's sheet (data/depth/goalie-coaches.csv), in Goldy's four roles (2026-12-24), Director first.
# "none" = Goldy confirmed nobody holds the role; a role with no row at all is a gap still to fill
ROLES = ["Director of Goaltending", "NHL Goalie Coach", "Development Goalie Coach (AHL)", "Goaltending Consultant", "Goaltending Scout"]
staff, links, farm = {}, {}, {}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "goalie-coaches.csv"), encoding="utf-8") as f:
    crew = [r for r in csv.DictReader(f) if r["club"] in CLUBS and r["name"] != "none"]
# employer "affiliate": works for the AHL or ECHL team, not the NHL club (Goldy, 2026-12-23), so the name goes with that team
for r in crew:
    if r["employer"] == "affiliate":
        farm.setdefault(r["club"], {}).setdefault(r["level"], []).append({"name": r["name"], "title": r["title"]})
for r in sorted((r for r in crew if r["employer"] != "affiliate"), key=lambda r: ROLES.index(r["role_group"])):
    here = staff.setdefault(r["club"], [])
    same = next((p for p in here if p["name"] == r["name"]), None)
    if same:                                            # one person in two roles shows once, under the first
        if r["level"] == "NHL": same["level"] = "NHL"
    else:
        here.append({"name": r["name"], "title": r["title"], "level": r["level"], "role": r["role_group"]})
    if r["source"].startswith("http") and r["source"] not in links.setdefault(r["club"], []): links[r["club"]].append(r["source"])
out.update(staff=staff, affiliateCoaches=farm, staffLinks=links, staffAsOf=max(r["checked"] for r in crew))
print(sum(map(len, staff.values())), "goaltending staff,", len(staff), "clubs")
# Team defence at 5v5 (Natural Stat Trick): the daily pull in data/nst/ when it is there, else the research folder's snapshot
daily = team_defence()
if daily:
    out.update(daily)
elif def_src:
    drows = [r for r in csv.DictReader(open(def_src, encoding="utf-8")) if r["season"] == SEASON and r["club"] in CLUBS]
    out.update(defence={r["club"]: {k: float(r[k]) for k in ("sa60", "xga60", "hdca60")} for r in drows},
               defenceAsOf=max(r["as_of"] for r in drows))
if "defence" in out: print(len(out["defence"]), "clubs of team defence, as of", out["defenceAsOf"])
with open("nhl-teams-data.js", "w", encoding="utf-8") as f:
    f.write("/* NHL Teams view: divisions and each club's goalies below the NHL (AHL, ECHL, prospects), from the NHL feed's\n"
            "   roster and prospect lists via build_nhl_teams.py, plus confirmed goaltending staff and Natural Stat Trick 5v5\n"
            "   team defence. NHL goalies come live from goalies-data.js. */\n")
    f.write("window.NHL_TEAMS = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(len(rows), "goalies,", len(depth), "clubs, as of", as_of)
