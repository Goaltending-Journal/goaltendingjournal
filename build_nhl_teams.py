"""Build nhl-teams-data.js for the NHL Teams view on goalies.html (Goldy, 2026-11-26).

Reads the NHL team goaltending depth chart from the project's research folder (research/nhl-goaltending-departments/
depth-chart.csv, built from the NHL feed: roster and prospect lists) and keeps only public feed facts: club, level, rank,
name, catches, birth year, draft and where the goalie plays now. No agents or contracts (still being verified).
NHL-level goalies are not taken from this file: the page lists them live from goalies-data.js.

Depth Charts round (Goldy, 2026-11-27): also reads the same folder's staff.csv (goalie coaches and goaltending staff;
only rows marked confirmed with a club source page) and team-defence.csv (Natural Stat Trick 5v5 team rates against).

    python build_nhl_teams.py path/to/depth-chart.csv path/to/staff.csv path/to/team-defence.csv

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
staff_src, def_src = (sys.argv[2:4] + [None, None])[:2]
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

# Goaltending staff: confirmed this season on the club's own staff page; NHL bench first, then the farm, then the front office
ROLES = ["Head Goalie Coach (NHL)", "Assistant Goalie Coach", "AHL Goalie Coach", "ECHL Goalie Coach", "Director of Goaltending",
         "Director of Goaltending Development", "Goaltending Consultant / Video", "Goaltending Scout"]
if staff_src:
    srows = [r for r in csv.DictReader(open(staff_src, encoding="utf-8")) if r["season"] == SEASON and r["status"] == "confirmed"
             and r["source_url"] and r["club"] in CLUBS and r["role_group"] in ROLES]
    staff, links = {}, {}
    for r in sorted(srows, key=lambda r: (r["club"], ROLES.index(r["role_group"]), r["person"])):
        if any(p["name"] == r["person"] and p["title"] == r["title_exact"].strip() for p in staff.get(r["club"], [])): continue   # listed twice on one page
        staff.setdefault(r["club"], []).append({"name": r["person"], "title": r["title_exact"].strip(), "level": r["level"], "role": r["role_group"]})
        if r["source_url"] not in links.setdefault(r["club"], []): links[r["club"]].append(r["source_url"])
    # Goldy's own coach list wins (2026-12-22): a row here replaces the club's rows for that role, and any other row for that person
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "depth", "goalie-coaches.csv"), encoding="utf-8") as f:
        ours = [r for r in csv.DictReader(f) if r["club"] in CLUBS]
    # employer "affiliate": works for the AHL or ECHL team, not the NHL club (Goldy, 2026-12-23), so the name goes with that team
    farm = {}
    for r in ours:
        if r["employer"] == "affiliate": farm.setdefault(r["club"], {}).setdefault(r["level"], []).append({"name": r["name"], "title": r["title"]})
    for c in {r["club"] for r in ours}:
        mine = [r for r in ours if r["club"] == c]
        roles, names = {r["role_group"] for r in mine}, {r["name"] for r in mine}
        staff[c] = [p for p in staff.get(c, []) if p["role"] not in roles and p["name"] not in names] + [
            {"name": r["name"], "title": r["title"], "level": r["level"], "role": r["role_group"]} for r in mine if r["employer"] != "affiliate"]
        staff[c].sort(key=lambda p: ROLES.index(p["role"]))
        for r in mine:
            if r["source"].startswith("http") and r["source"] not in links.setdefault(c, []): links[c].append(r["source"])
    out.update(staff=staff, affiliateCoaches=farm, staffLinks=links, staffAsOf=max(r["source_date"] or r["as_of"] for r in srows))
    print(len(srows), "confirmed staff,", len(staff), "clubs")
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
