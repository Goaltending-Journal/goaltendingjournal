"""Projected starting goalies for the NHL Goalie Zone (Goldy, 2026-12-30).

Reads today's starters through PuckAPI (https://puckapi.com, get_starting_goalies, 5 credits a read; free plan: 500 a month).
Needs the key in PUCKAPI_KEY. Without it nothing changes. Never print a reply.
A read is skipped when every starter in the file is already confirmed, or when the month's credits are running low.

Writes starters-data.js  window.STARTERS: date, asOf, games {NHL game id: [away, home]}, each [NHL id, name, 1 if confirmed] or null

    python build_starters.py            one read
    python build_starters.py --test     checks the reading with made-up games, no network
"""
import calendar, json, os, re, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
OUT = HERE / "starters-data.js"
DAILY = 12   # credits the other daily reads may need for each day left in the month


def old():
    if not OUT.exists():
        return {}
    s = OUT.read_text(encoding="utf-8")
    return json.JSONDecoder().raw_decode(s[s.index("{", s.index("window.STARTERS")):])[0]


def pick(report):
    """{game id: [away, home]} from one reply. Only an announced or expected starter counts; a weaker guess stays open."""
    out = {}
    for g in report["games"]:
        side = []
        for w in ("away", "home"):
            p = (g.get(w) or {}).get("goalie") or {}
            side.append([int(p["player_id"]), p["name"], int(p["status"] == "confirmed")] if p.get("player_id") and p.get("status") in ("confirmed", "expected") else None)
        out[str(g["game_id"])] = side
    return out


def need(was, today, day, days):
    """Is a read worth its credits?"""
    if was.get("date") == today:
        if all(s and s[2] for g in was["games"].values() for s in g):
            return "every starter is confirmed"
        left = was.get("left")
        if left is not None and left < 5 + DAILY * (days - day):
            return f"{left} credits left this month, kept for the daily reads"
    return ""


def write(report, asof, left):
    d = {"date": report["date"], "asOf": asof, "left": left, "games": pick(report)}
    OUT.write_text("/* Today's projected starting goalies, via PuckAPI, by build_starters.py. games: {NHL game id: [away, home]}, each [NHL id, name, 1 if confirmed] or null. */\n"
                   f"window.STARTERS = {json.dumps(d, ensure_ascii=False, separators=(',', ':'))};\n", encoding="utf-8")
    return d


def test():
    side = lambda i, s: {"team": "X", "goalie": {"name": f"G {i}", "player_id": i, "status": s}}
    got = pick({"games": [{"game_id": "1", "away": side(1, "confirmed"), "home": side(2, "expected")}, {"game_id": "2", "away": side(3, "likely"), "home": {"team": "Y", "goalie": None}}]})
    assert got == {"1": [[1, "G 1", 1], [2, "G 2", 0]], "2": [None, None]}, got
    done = {"date": "d", "left": 300, "games": {"1": [[1, "a", 1], [2, "b", 1]]}}
    assert need(done, "d", 5, 31) and not need(done, "e", 5, 31) and not need({**done, "games": got}, "d", 10, 31)
    assert need({**done, "left": 50, "games": got}, "d", 10, 31) and not need({}, "d", 1, 31)
    print("all good")


def main():
    key = os.environ.get("PUCKAPI_KEY", "").strip()
    if not key:
        return print("No PUCKAPI_KEY: the projected starters are left as they are.")
    now = datetime.now(ZoneInfo("America/New_York"))
    why = need(old(), str(now.date()), now.day, calendar.monthrange(now.year, now.month)[1])
    if why:
        return print(f"Not read: {why}.")
    req = urllib.request.Request("https://mcp.puckapi.com/v1/get_starting_goalies", data=json.dumps({"date": str(now.date())}).encode(), method="POST",
                                 headers={"x-api-key": key, "Content-Type": "application/json", "User-Agent": "grp-goalie-stats"})
    with urllib.request.urlopen(req, timeout=60) as r:
        report, left = json.load(r)["data"], r.headers.get("x-credits-remaining")
    d = write(report, datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), int(left) if re.fullmatch(r"\d+", left or "") else None)
    print(f"{len(d['games'])} games, {sum(bool(s and s[2]) for g in d['games'].values() for s in g)} starters confirmed; {left} credits left this month")


if __name__ == "__main__":
    test() if "--test" in sys.argv else main()
