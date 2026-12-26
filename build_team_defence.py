"""Refresh the 5v5 Team Defense on NHL Depth Charts from the daily Natural Stat Trick pull (Goldy, 2026-12-22).

Reads data/nst/teams_<season>_5v5.csv (saved by fetch_nst.py) and replaces only `defence` and `defenceAsOf` in
nhl-teams-data.js: shots, expected goals and high-danger chances against per 60 minutes. The rest of that file comes
from build_nhl_teams.py, which is run by hand. An incomplete table changes nothing.

    python build_team_defence.py
"""
import csv, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# Natural Stat Trick writes club names in full, without the dot in St. Louis
CLUBS = {
    "Anaheim Ducks": "ANA", "Boston Bruins": "BOS", "Buffalo Sabres": "BUF", "Calgary Flames": "CGY",
    "Carolina Hurricanes": "CAR", "Chicago Blackhawks": "CHI", "Colorado Avalanche": "COL", "Columbus Blue Jackets": "CBJ",
    "Dallas Stars": "DAL", "Detroit Red Wings": "DET", "Edmonton Oilers": "EDM", "Florida Panthers": "FLA",
    "Los Angeles Kings": "LAK", "Minnesota Wild": "MIN", "Montreal Canadiens": "MTL", "Nashville Predators": "NSH",
    "New Jersey Devils": "NJD", "New York Islanders": "NYI", "New York Rangers": "NYR", "Ottawa Senators": "OTT",
    "Philadelphia Flyers": "PHI", "Pittsburgh Penguins": "PIT", "San Jose Sharks": "SJS", "Seattle Kraken": "SEA",
    "St Louis Blues": "STL", "Tampa Bay Lightning": "TBL", "Toronto Maple Leafs": "TOR", "Utah Mammoth": "UTA",
    "Vancouver Canucks": "VAN", "Vegas Golden Knights": "VGK", "Washington Capitals": "WSH", "Winnipeg Jets": "WPG",
}
COLS = {"sa60": "SA/60", "xga60": "xGA/60", "hdca60": "HDCA/60"}


def team_defence(nst=ROOT / "data" / "nst"):
    """{"defence": {club: rates}, "defenceAsOf": date} from the latest daily pull, or None if there is none."""
    summary = nst / "summary.json"
    teams = json.loads(summary.read_text(encoding="utf-8")).get("teams") if summary.exists() else None
    if not teams:
        return None
    with open(nst / teams["file"], encoding="utf-8") as f:
        rows = {CLUBS.get(r["Team"].replace(".", ""), r["Team"]): {k: float(r[c]) for k, c in COLS.items()} for r in csv.DictReader(f)}
    return {"defence": rows, "defenceAsOf": teams["fetched_at"][:10]}


def main():
    new = team_defence()
    if not new:
        print("No daily team table yet; nhl-teams-data.js is unchanged")
        return 0
    path = ROOT / "nhl-teams-data.js"
    text = path.read_text(encoding="utf-8")
    start, end = text.index("{", text.index("window.NHL_TEAMS")), text.rindex("}") + 1
    data = json.loads(text[start:end])
    clubs = {c for d in data["divisions"] for c in d["teams"]}
    if set(new["defence"]) != clubs:
        print(f"Team names don't match our 32 clubs: {sorted(set(new['defence']) ^ clubs)}", file=sys.stderr)
        return 1
    data.update(new)
    path.write_text(text[:start] + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + text[end:], encoding="utf-8")
    print(f"Team defence for {len(clubs)} clubs, as of {new['defenceAsOf']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
