"""Keep every finished NHL game's goalie lines (who started, shots, goals, ice time and decision) in data/starts/<season>.json.
build_workload.py reads them for the Workload Tracker on NHL Depth Charts and in the goalie sidebar.

  python build_goalie_starts.py

Reads the schedule week by week (api-web.nhle.com) from the start of the season to today, then the box score of every
finished regular-season game it doesn't have yet.
"""

import json
import sys
import time
from datetime import date, datetime
from pathlib import Path

from build_goal_map import API, EASTERN, get, season_start

DATA_DIR = Path(__file__).resolve().parent / "data" / "starts"
CACHE_VERSION = 1
DONE = {"OFF", "FINAL"}


def toi_s(t):
    m, _, s = (t or "0:0").partition(":")
    return int(m) * 60 + int(s or 0)


def schedule(start_year, last_day):
    """Every regular-season game from 1 September to last_day: id -> date, away, home, state."""
    games, day = {}, date(start_year, 9, 1)
    while day <= last_day:
        sched = get(f"{API}/schedule/{day.isoformat()}")
        for wk in sched.get("gameWeek", []):
            for g in wk.get("games", []):
                if g.get("gameType") == 2 and wk["date"] <= last_day.isoformat():
                    games[g["id"]] = dict(gid=g["id"], date=wk["date"], away=g["awayTeam"]["abbrev"],
                                          home=g["homeTeam"]["abbrev"], state=g.get("gameState", "FUT"))
        nxt = sched.get("nextStartDate")
        if not nxt:
            break
        day = date.fromisoformat(nxt)
    return games


def read_box(box):
    """One game's goalie lines and score, from its box score."""
    lines = []
    for side in ("awayTeam", "homeTeam"):
        team = box[side]["abbrev"]
        for g in box.get("playerByGameStats", {}).get(side, {}).get("goalies", []):
            sv, _, sa = (g.get("saveShotsAgainst") or "0/0").partition("/")
            lines.append(dict(team=team, pid=g["playerId"], name=g.get("name", {}).get("default", str(g["playerId"])),
                              starter=bool(g.get("starter")), toi=toi_s(g.get("toi")), sv=int(sv or 0), sa=int(sa or 0),
                              ga=int(g.get("goalsAgainst") or 0), dec=g.get("decision") or ""))
    return {"v": CACHE_VERSION, "lines": lines, "away": box["awayTeam"].get("score"), "home": box["homeTeam"].get("score"),
            "ot": (box.get("gameOutcome") or {}).get("lastPeriodType") or (box.get("periodDescriptor") or {}).get("periodType") or "REG"}


def main():
    today = datetime.now(EASTERN).date()
    start_year = season_start(today)
    path = DATA_DIR / f"{start_year}{start_year + 1}.json"
    kept = {}
    if path.exists():
        kept = {int(k): v for k, v in json.loads(path.read_text(encoding="utf-8")).items() if v.get("v") == CACHE_VERSION}
    new = 0
    for gid, g in sorted(schedule(start_year, today).items()):
        if g["state"] not in DONE or gid in kept:
            continue
        if new:
            time.sleep(0.3)  # be gentle with the feed
        try:
            kept[gid] = read_box(get(f"{API}/gamecenter/{gid}/boxscore"))
            new += 1
        except Exception as e:  # one bad game should not stop the rest
            print(f"Skipped game {gid}: {e}", file=sys.stderr)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({str(k): kept[k] for k in sorted(kept)}, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{new} box scores read; {len(kept)} games kept in {path.name}")


if __name__ == "__main__":
    main()
