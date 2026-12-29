"""NHL goalies who are out, and when they are expected back (Goldy, 2026-12-28: "Road back for sure!").

Reads the NHL injury report through PuckAPI (https://puckapi.com, get_injuries, 2 credits a run; free plan: 500 a month).
Needs the key in PUCKAPI_KEY. Without it nothing changes. Never print a reply.

Writes goalie-out-data.js  window.GOALIE_OUT for goalie-out.js:
    goalies: [NHL id, name, club, status, out since, expected back, 1 if out since before the reports began], soonest back first
The injury itself is never saved, and goalies away for personal reasons or suspended are left out.

    python build_goalie_out.py            one run
    python build_goalie_out.py --test     checks the reading with made-up goalies, no network
"""
import json, os, re, sys, urllib.request
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "goalie-out-data.js"
SEASON = ("2026-09-28", "2027-04-10")
FIRST = "2026-11-30"   # PuckAPI's first daily report; a goalie already on it went out that day or earlier
NOT_HURT = re.compile(r"personal|suspen|not injury|conditioning|family", re.I)


def js(name):
    f = HERE / name
    if not f.exists():
        return {}
    s = re.sub(r"/\*.*?\*/", "", f.read_text(encoding="utf-8"), count=1, flags=re.S)
    return json.JSONDecoder().raw_decode(s[s.index("{", s.index("window.")):])[0]


def goalie_names():
    """NHL id -> our spelling, for every goalie the site knows."""
    teams, out = js("nhl-teams-data.js"), {}
    for gs in [js("goalies-data.js").get("goalies", []), *teams.get("nhl", {}).values(), *teams.get("depth", {}).values()]:
        out.update({int(g["id"]): g["name"] for g in gs if g.get("id")})
    return out


def pick(report, names, old=()):
    """The goalies on one report. A goalie listed yesterday too keeps the earlier start, since the report's own date can move."""
    was = {g[0]: g for g in old}
    out = []
    for r in report["injuries"]:
        i = r["player_id"]
        if i not in names or NOT_HURT.search(" ".join(str(r.get(k) or "") for k in ("status", "injury", "detail"))):
            continue
        since = min(d for d in (r.get("entry_date"), r.get("first_seen")) if d)
        early = int(since >= FIRST and r.get("first_seen") == FIRST)
        if i in was and was[i][4] <= since:
            since, early = was[i][4], was[i][6]
        out.append([i, names[i], r["team"], r["status"], since, r.get("expected_return") or "", early])
    return sorted(out, key=lambda g: (g[5] or "9999", g[4], g[1]))


def write(goalies, day):
    head = "/* NHL goalies who are out and when they are expected back, NHL injury report via PuckAPI, by build_goalie_out.py.\n   [NHL id, name, club, status, out since, expected back, 1 if out since before the reports began], soonest back first */\n"
    d = {"asOf": day, "from": SEASON[0], "to": SEASON[1]}
    OUT.write_text(head + "window.GOALIE_OUT = " + json.dumps(d)[:-1] + ', "goalies": [\n' + ",\n".join(json.dumps(g, ensure_ascii=False) for g in goalies) + "]};\n", encoding="utf-8")


def main():
    key = os.environ.get("PUCKAPI_KEY", "").strip()
    if not key:
        print("No PUCKAPI_KEY: the list of goalies who are out is left as it is.")
        return
    names = goalie_names()
    if len(names) < 60:
        raise SystemExit("Too few goalies in the site's own files to tell who plays goal; nothing written.")
    req = urllib.request.Request("https://mcp.puckapi.com/v1/get_injuries", data=b"{}", method="POST",
                                 headers={"x-api-key": key, "Content-Type": "application/json", "User-Agent": "grp-goalie-stats"})
    with urllib.request.urlopen(req, timeout=60) as r:
        report, left = json.load(r)["data"], r.headers.get("x-credits-remaining")
    if not report.get("injuries"):
        raise SystemExit("The injury report came back empty; nothing written.")
    got = pick(report, names, js(OUT.name).get("goalies", []))
    write(got, report["date"])
    print(f"{len(got)} goalies out; {left} credits left this month")


def test():
    names = {1: "Ann Able", 2: "Ben Baker", 3: "Cam Cole", 4: "Dee Dunn", 5: "Eve Ellis"}
    row = lambda i, **k: {"player_id": i, "name": "x", "team": "AAA", "status": "Out", "injury": "Lower Body", "detail": None, "expected_return": "2027-01-09", "entry_date": "2026-12-20", "first_seen": "2026-12-18", **k}
    rep = {"injuries": [row(1), row(2, injury="Personal"), row(3, first_seen=FIRST, entry_date="2026-12-16", expected_return="2027-01-02"),
                        row(4, first_seen=FIRST, entry_date="2026-10-11", expected_return=None), row(5, status="Suspension"), row(99)]}
    got = pick(rep, names, [[1, "Ann Able", "AAA", "Out", "2026-12-15", "2027-01-05", 0]])
    assert [g[1] for g in got] == ["Cam Cole", "Ann Able", "Dee Dunn"], got   # not the personal leave, the suspension or the skater
    assert got[0][4:] == [FIRST, "2027-01-02", 1]          # already on the first report
    assert got[1][4:] == ["2026-12-15", "2027-01-09", 0]   # keeps the earlier start, takes the new return date
    assert got[2][4:] == ["2026-10-11", "", 0]             # no return date goes last
    assert "Lower Body" not in json.dumps(got)
    print("all good")


if __name__ == "__main__":
    test() if "--test" in sys.argv else main()
