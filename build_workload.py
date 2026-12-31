"""Build workload-data.js: how each NHL club uses its goalies this season, for Workload Forensics on NHL Depth Charts
and the Workload part of the goalie sidebar (goalies.html).

  python3 build_workload.py          (after build_goal_map.py, build_goalie_starts.py and fetch_nst.py)
  python3 build_workload.py --test

Uses only files the daily job already keeps: data/goal-map/<season>.jsonl (dates, home and away), data/starts/<season>.json
(who started, shots and goals) and data/nst/teams_<season>_5v5.csv (each club's points percentage, for opponent rank).

- The starter is the goalie the box score marks. A few games have no mark: then it is the goalie with the decision, else
  the one with the most ice time.
- Opponents are ranked by points percentage as of the last build, not as of game day.
- A back-to-back is any two of the club's games on consecutive dates.
"""

import csv
import json
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).parent
SEASON = "20262027"
ALIAS = {"St Louis Blues": "STL", "Montreal Canadiens": "MTL"}   # Natural Stat Trick's spellings


def starter(lines):
    return (next((x for x in lines if x["starter"]), None) or next((x for x in lines if x["dec"] and x["toi"]), None)
            or max(lines, key=lambda x: x["toi"]))


def club_games(games, starts):
    """{club: [[date, opponent, 1 if home, starter id, [[id, shots, goals, 1 if started], ...]], ...]}, oldest first."""
    out = {}
    for g in sorted(games, key=lambda g: (g["date"], g["id"])):
        for me, opp, home in ((g["home"], g["away"], 1), (g["away"], g["home"], 0)):
            lines = [x for x in starts.get(str(g["id"]), {}).get("lines", []) if x["team"] == me]
            if not lines:
                continue
            s = starter(lines)
            out.setdefault(me, []).append([g["date"], opp, home, s["pid"],
                                           [[x["pid"], x["sa"], x["ga"], int(x is s)] for x in lines if x is s or x["toi"]]])
    return out


def back_to_back(games):
    d = [date.fromisoformat(g[0]).toordinal() for g in games]
    return [(i > 0 and d[i] - d[i - 1] == 1) or (i + 1 < len(d) and d[i + 1] - d[i] == 1) for i in range(len(d))]


def build(games, starts, points, division):
    rank = {c: i + 1 for i, c in enumerate(sorted(points, key=lambda c: (-points[c], c)))}
    return {"rank": rank, "div": division, "clubs": {c: [g + [int(b)] for g, b in zip(l, back_to_back(l))]
                                                       for c, l in sorted(club_games(games, starts).items())}}


def test():
    ln = lambda t, p, s, toi, dec="": dict(team=t, pid=p, starter=s, toi=toi, dec=dec, sa=30, ga=2)
    games = [dict(id=2, date="2026-10-02", home="AAA", away="BBB"), dict(id=1, date="2026-10-01", home="BBB", away="AAA"),
             dict(id=3, date="2026-10-05", home="AAA", away="BBB")]
    starts = {"1": {"lines": [ln("AAA", 1, True, 3600, "W"), ln("AAA", 2, False, 0), ln("BBB", 9, True, 3600, "L")]},
             "2": {"lines": [ln("AAA", 1, False, 900), ln("AAA", 2, False, 2700, "L"), ln("BBB", 9, True, 3600, "W")]},
             "3": {"lines": [ln("AAA", 1, False, 2000), ln("AAA", 2, False, 1600), ln("BBB", 9, True, 3600, "W")]}}
    d = build(games, starts, {"AAA": .4, "BBB": .6}, {})
    a = d["clubs"]["AAA"]
    assert [g[0] for g in a] == ["2026-10-01", "2026-10-02", "2026-10-05"], "oldest first"
    assert [g[3] for g in a] == [1, 2, 1], "starter: marked, else the decision, else most ice time"
    assert [len(g[4]) for g in a] == [1, 2, 2], "goalies who never went in are left out"
    assert [g[5] for g in a] == [1, 1, 0], "back-to-back"
    assert d["rank"] == {"BBB": 1, "AAA": 2}
    print("All good.")


def main():
    games = [json.loads(l) for l in (HERE / f"data/goal-map/{SEASON}.jsonl").open(encoding="utf-8")]
    starts = json.loads((HERE / f"data/starts/{SEASON}.json").read_text(encoding="utf-8"))
    teams = json.loads((HERE / "team-colours.json").read_text(encoding="utf-8"))["teams"]
    code = {**{t["name"]: c for c, t in teams.items()}, **ALIAS}
    with (HERE / f"data/nst/teams_{SEASON}_5v5.csv").open(encoding="utf-8-sig") as f:
        points = {code[r["Team"]]: float(r["Point %"]) for r in csv.DictReader(f)}
    s = (HERE / "nhl-teams-data.js").read_text(encoding="utf-8")
    s = s[s.index("window.NHL_TEAMS"):]
    divs = json.JSONDecoder().raw_decode(s[s.index("{"):])[0]["divisions"]
    d = build(games, starts, points, {c: v["name"] for v in divs for c in v["teams"]})
    if len(d["rank"]) != 32 or len(d["clubs"]) != 32:
        sys.exit(f"Expected 32 clubs, got {len(d['rank'])} ranked and {len(d['clubs'])} with games. Left workload-data.js alone.")
    f = HERE / f"data/minors/{SEASON}.json"   # build_minors.py: AHL and ECHL games, by the sheet's names
    d = {"asOf": max(g["date"] for g in games), **d, "minors": json.loads(f.read_text(encoding="utf-8"))["goalies"] if f.exists() else {}}
    (HERE / "workload-data.js").write_text(
        "/* How each NHL club uses its goalies this season. Rebuilt by build_workload.py.\n"
        "   rank: by points percentage (Natural Stat Trick). clubs: [date, opponent, home, starter id, [[goalie id, shots, goals, started]], back-to-back] per game.\n"
        "   minors: [league, date, team, opponent, home, shots, started] per AHL and ECHL game (PuckAPI). */\n"
        f"window.WORKLOAD = {json.dumps(d, separators=(',', ':'))};\n", encoding="utf-8")
    print(f"{sum(map(len, d['clubs'].values())) // 2} games, through {d['asOf']}.")


if __name__ == "__main__":
    test() if "--test" in sys.argv else main()
