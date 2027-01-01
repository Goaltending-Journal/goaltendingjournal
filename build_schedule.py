"""Build schedule-data.js: every game of the NHL season by day, for the calendar on GoalieZone (nhl/index.html).

  python build_schedule.py

Reads the whole season week by week (api-web.nhle.com), so moved and postponed games are right again each morning.
Each game is [id, away, home, start time (UTC), away score, home score, how it ended]; a game not played yet stops after the start time.
GoalieZone reads the plays of a past night itself, one game at a time, when somebody opens it.
"""

import json
import re
import sys
from datetime import date, datetime
from pathlib import Path

from build_goal_map import API, EASTERN, get, season_start

OUT = Path(__file__).resolve().parent / "schedule-data.js"
DONE = {"OFF", "FINAL"}
GONE = {"PPD", "CNCL"}   # postponed with no new date, or cancelled


def read_week(sched):
    """One answer of the schedule feed: day -> its games."""
    days = {}
    for wk in sched.get("gameWeek", []):
        for g in wk.get("games", []):
            if g.get("gameType") not in (2, 3) or g.get("gameScheduleState") in GONE:
                continue
            row = [g["id"], g["awayTeam"]["abbrev"], g["homeTeam"]["abbrev"], g["startTimeUTC"]]
            if g.get("gameState") in DONE:
                row += [g["awayTeam"].get("score", 0), g["homeTeam"].get("score", 0), (g.get("gameOutcome") or {}).get("lastPeriodType", "REG")]
            days.setdefault(wk["date"], []).append(row)
    return days


def write(days, as_of):
    body = ",\n".join(f'"{d}":{json.dumps(sorted(days[d], key=lambda g: (g[3], g[0])), separators=(",", ":"))}' for d in sorted(days))
    OUT.write_text("/* Every game of the NHL season by day, by build_schedule.py (see there for what each game holds). */\n"
                   f'window.SCHEDULE = {{"asOf":"{as_of}","days":{{\n{body}\n}}}};\n', encoding="utf-8")


def main():
    today = datetime.now(EASTERN).date()
    start = season_start(today)
    days, day = {}, date(start, 9, 1)
    while day < date(start + 1, 7, 15):
        sched = get(f"{API}/schedule/{day.isoformat()}")
        days.update(read_week(sched))
        nxt = sched.get("nextStartDate")
        if not nxt or date.fromisoformat(nxt) <= day:
            break
        day = date.fromisoformat(nxt)
    n = sum(map(len, days.values()))
    had = len(re.findall(r"\[20\d{8},", OUT.read_text(encoding="utf-8"))) if OUT.exists() else 0
    if n < had * .9 and today.month not in (9, 10):   # half an answer from the feed: keep the last good one
        sys.exit(f"Only {n} games came back and {had} are saved, so schedule-data.js is unchanged")
    write(days, today.isoformat())
    print(f"{n} games on {len(days)} days")


if __name__ == "__main__":
    main()
