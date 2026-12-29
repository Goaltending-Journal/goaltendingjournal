"""Build data/minors/<season>.json: every AHL and ECHL game played this season by a goalie on NHL Depth Charts
(date, opponent, shots faced), for Workload Forensics on goalies.html. build_workload.py puts it in workload-data.js.

  python3 build_minors.py            (daily; needs the key in PUCKAPI_KEY, without it nothing changes)
  python3 build_minors.py --test

From PuckAPI. The first run lists the season's games (5 credits a page, 500 games a page). After that the schedule and each
game's detail are free, so a normal day costs nothing. A goalie new to the depth sheet triggers one more full read.
Sweater numbers go in data/minors/numbers.json: a goalie whose latest team has none there is looked up once (2 credits), a few a day.
Only goalies on our sheet are kept, never whole games. Never print a reply.

Shots faced: the goalie's saves plus the goals the team allowed, so an empty-net goal can add one. When two goalies played for
a team, the feed can't say who allowed which goal, so each has only the shots they saved.
"""

import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).parent
SEASON, START = "20262027", "2026-09-25"
OUT = HERE / f"data/minors/{SEASON}.json"
LEAGUES = ("ahl", "echl")
# PuckAPI's spelling where it differs from the sheet's by more than accents (checked with search_players, 2026-12-29)
SPELLED = {"Egor Velmakin": "Yegor Velmakin", "Yaroslav Korostelyov": "Yaroslav Korostelev", "Nikita Novosyolov": "Nikita Novoselov",
           "Mitchell Gibson": "Mitch Gibson", "Matt Villalta": "Matthew Villalta"}


def plain(name):
    s = "".join(c for c in unicodedata.normalize("NFKD", name.translate({0xf8: "o", 0xd8: "O"})) if not unicodedata.combining(c))
    return re.sub(r"[^a-z]", "", s.lower())


def sheet_names():
    s = (HERE / "nhl-teams-data.js").read_text(encoding="utf-8")
    s = s[s.index("window.NHL_TEAMS"):]
    t = json.JSONDecoder().raw_decode(s[s.index("{"):])[0]
    rows = [r for src in ("nhl", "depth") for l in t[src].values() for r in l]
    return sorted({r["name"] for r in rows if r.get("level") != "EBUG"})


def lines(d, names):
    """[[our name, [date, league-free row]]] for one game's detail; names is {plain name: our name}."""
    g, box, out = d["game"], d.get("box_score") or {}, []
    if g["gameState"] not in ("FINAL", "OFF") or g["gameType"] != "regular":
        return None if g["gameState"] not in ("FINAL", "OFF") else []
    if not box.get("goalies"):
        return None
    st = d.get("goalie_starts") or {}
    starts = {st.get("homeGoalieId"), st.get("awayGoalieId")}
    known = {st.get("homeGoalieId"): st.get("homeGoalieName"), st.get("awayGoalieId"): st.get("awayGoalieName")}
    for x in box["goalies"]:
        n = names.get(plain(x.get("name") or known.get(x.get("player_id")) or ""))   # the box score sometimes leaves a name out
        if not n or x.get("saves") is None:
            continue
        home = x["team"] == g["homeTeam"]
        alone = sum(y["team"] == x["team"] for y in box["goalies"]) == 1
        allowed = g["awayScore"] if home else g["homeScore"]
        if g.get("endedIn") == "SO" and allowed > (g["homeScore"] if home else g["awayScore"]):
            allowed -= 1   # the shootout winner counts in the score, but no goalie allowed it
        out.append([n, [g["gameDate"], x["team"], g["awayTeam"] if home else g["homeTeam"], int(home),
                        x["saves"] + (allowed if alone else 0), int(x["player_id"] in starts)]])
    return out


def worn(goalies, numbers):
    """Goalies whose latest AHL or ECHL team has no number on file yet: [[name, "AHL:SD"]]. A number not found is kept as 0, so it is asked once."""
    return [[n, k] for n, l in goalies.items() for k in [f"{l[-1][0]}:{l[-1][2]}"] if k not in numbers.get(n, {})]


def main():
    key = os.environ.get("PUCKAPI_KEY", "").strip()
    if not key:
        print("No PUCKAPI_KEY: AHL and ECHL games are left as they are.")
        return

    def ask(tool, **body):
        for wait in (2, 8, 20, 0):
            req = urllib.request.Request(f"https://mcp.puckapi.com/v1/{tool}", data=json.dumps(body).encode(), method="POST",
                                         headers={"x-api-key": key, "Content-Type": "application/json", "User-Agent": "grp-goalie-stats"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    d = json.load(r)
                return d.get("data", d) if isinstance(d.get("data"), dict) else d
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 502, 503, 504) or not wait:
                    sys.exit(f"PuckAPI answered {e.code} to {tool}")
                time.sleep(wait)

    today, names = date.today(), sheet_names()
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    full = "--refill" in sys.argv or not old or bool(set(names) - set(old["names"]))
    new = {"asOf": str(today), "names": names, "waiting": {}, "goalies": {} if full else old["goalies"]}
    by, read, lost, odd = {plain(x): n for n in names for x in (n, SPELLED.get(n, n))}, 0, 0, 0
    for L in LEAGUES:
        wait = {} if full else dict(old["waiting"].get(L, {}))
        at = 0 if full else None
        while at is not None:
            r = ask("get_games", league=L, season=SEASON, game_type="regular", date_from=START, date_to=str(today), limit=500, offset=at)
            wait.update({g["id"]: g["gameDate"] for g in r["games"]})
            at = r.get("next_offset")
        r = ask("get_schedule", league=L, days=14)
        wait.update({str(g["id"]): g["gameDate"] for g in r["upcoming_games"] if g.get("gameType", "regular") == "regular"})
        due = sorted(i for i, d in wait.items() if d < str(today))
        for k in range(0, len(due), 7):
            r = ask("get_game_detail", league=L, game_ids=due[k:k + 7])
            got = r.get("games") or r.get("results") or []
            for d in got if isinstance(got, list) else got.values():
                d = d.get("result", d) if "game" not in d else d
                try:
                    rows = lines(d, by)
                except (KeyError, TypeError):   # a game in a shape we don't know: leave it waiting, count it
                    rows, odd = None, odd + 1
                if rows is None:
                    continue
                read += 1
                wait.pop(str(d["game"]["id"]), None)
                for n, row in rows:
                    new["goalies"].setdefault(n, []).append([L.upper(), *row])
            time.sleep(.25)
        late = str(today - timedelta(days=10))   # postponed or never scored: stop asking
        lost += sum(d < late for d in wait.values())
        new["waiting"][L] = {i: d for i, d in sorted(wait.items()) if d >= late}
    if full and not read:
        sys.exit("No game could be read. Left the file alone.")
    new["goalies"] = {n: sorted(l, key=lambda x: x[1]) for n, l in sorted(new["goalies"].items()) if n in names}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(new, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    path = HERE / "data/minors/numbers.json"
    numbers = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    for n, k in worn(new["goalies"], numbers)[:8]:
        L, team = k.split(":")
        r = ask("search_players", league=L.lower(), query=SPELLED.get(n, n).split()[-1], active=False, limit=50)
        hit = [p for p in r.get("players", []) if by.get(plain(p["name"])) == n and p["team"] == team]
        numbers.setdefault(n, {})[k] = (hit[0].get("jerseyNumber") or 0) if hit else 0
    path.write_text(json.dumps({n: numbers[n] for n in sorted(numbers)}, ensure_ascii=False, indent=0), encoding="utf-8")
    feed = (HERE / "goalie-moves-data.js").read_text(encoding="utf-8")   # a goalie the NHL feed has down there and we don't: check SPELLED
    feed = json.JSONDecoder().raw_decode(feed[feed.index("{", feed.index("window.")):])[0]["goalies"].values()
    miss = sorted(g["name"] for g in feed if g["name"] in names and g["name"] not in new["goalies"] and any(x["gp"] and x["league"] in ("AHL", "ECHL") for x in g["stops"]))
    if miss:
        print("In the NHL feed's AHL or ECHL totals but not found here:", ", ".join(miss))
    print(f"{read} AHL and ECHL games read, {lost} given up, {odd} unreadable, {len(new['goalies'])} goalies with games")


def test():
    gl = lambda n, p, t, sv: dict(name=n, player_id=p, team=t, saves=sv, shots_against=sv)
    game = lambda h, a, **k: dict(gameDate="2026-12-27", homeTeam="WBS", awayTeam="HER", homeScore=h, awayScore=a, gameState="FINAL", gameType="regular", id="1", **k)
    names = {plain("Rémi Poirier"): "Remi Poirier", plain("Joel Blomqvist"): "Joel Blomqvist"}
    d = dict(game=game(5, 4, endedIn="REG"), goalie_starts=dict(homeGoalieId=1, awayGoalieId=2),
             box_score=dict(goalies=[gl("Joel Blomqvist", 1, "WBS", 42), gl("Rémi Poirier", 2, "HER", 26), gl("Someone Else", 3, "XXX", 1)]))
    assert lines(d, names) == [["Joel Blomqvist", ["2026-12-27", "WBS", "HER", 1, 46, 1]], ["Remi Poirier", ["2026-12-27", "HER", "WBS", 0, 31, 1]]]
    d["game"] = game(5, 4, endedIn="SO")
    assert lines(d, names)[1][1][4] == 30, "the shootout winner is not a goal against"
    d["box_score"]["goalies"][2]["team"] = "HER"
    assert lines(d, names)[1][1][4] == 26, "two goalies: saves only"
    d["box_score"]["goalies"][0]["name"] = None
    d["goalie_starts"]["homeGoalieName"] = "Joel Blomqvist"
    assert lines(d, names)[0][0] == "Joel Blomqvist", "no name in the box score: the starter's name"
    assert plain("Mads Søgaard") == plain("Mads Sogaard")
    d["game"]["gameState"] = "LIVE"
    assert lines(d, names) is None, "not finished: ask again tomorrow"
    assert worn({"A": [["AHL", "d", "SD"], ["ECHL", "e", "TUL"]], "B": [["AHL", "d", "SD"]]}, {"A": {"AHL:SD": 1}, "B": {"AHL:SD": 0}}) == [["A", "ECHL:TUL"]]
    print("all good")


if __name__ == "__main__":
    test() if "--test" in sys.argv else main()
