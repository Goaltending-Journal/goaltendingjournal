"""Which goalies have never played, or never started, in the NHL, for the GoalieZone alerts (goalie-alerts.js; Goldy, 2026-12-30).

Reads goalie-careers-data.js and goalies-data.js (NHL feeds, so run it after build_goalie_moves.py) and the clubs' emergency goalies in
data/depth (the EBUG rows of the sheets, and ebug-profiles.csv). A goalie is listed only when the records say so: anyone without a career
on file, or with an old season whose starts we don't have, is left out.

Writes goalie-firsts-data.js  window.GOALIE_FIRSTS: asOf, gp0 [ids with no NHL game], gs0 [ids with no NHL start], ebugs {club: [names]}
"""
import csv, json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def js(name):
    s = (HERE / name).read_text(encoding="utf-8")
    return json.JSONDecoder().raw_decode(s[s.index("{", s.index("window.")):])[0]


def firsts(careers, goalies):
    cols, seasons = careers["cols"], {str(g["id"]): g["seasons"] for g in goalies["goalies"]}
    gp0, gs0 = [], []
    for pid, rows in careers["goalies"].items():
        if not pid.isdigit():
            continue
        nhl = [r for r in (dict(zip(cols, r)) for r in rows) if r["league"] == "NHL" and r["type"] != "country"]
        mine, played = seasons.get(pid, {}), {}
        for r in nhl:
            y = f'{r["season"][:4]}-{r["season"][6:]}'
            played[y] = played.get(y, 0) + (r["gp"] or 0) if r["type"] == "season" else 99   # a playoff game: leave him out
        if not sum(played.values()) and not any(s["gp"] for s in mine.values()):
            gp0.append(int(pid))
        if all((mine.get(y) or {}).get("gs") == 0 and mine[y]["gp"] >= gp for y, gp in played.items() if gp) and not any(s.get("gs") != 0 for s in mine.values() if s["gp"]):
            gs0.append(int(pid))
    return sorted(gp0), sorted(gs0)


def main():
    careers, ebugs = js("goalie-careers-data.js"), {}
    rows = [r for p in sorted((HERE / "data" / "depth").glob("*-sheet.csv")) for r in csv.DictReader(p.open(encoding="utf-8")) if r["level"] == "EBUG"]
    for r in rows + list(csv.DictReader((HERE / "data" / "depth" / "ebug-profiles.csv").open(encoding="utf-8"))):
        if r["name"] and r["name"] not in ebugs.setdefault(r["club"], []):
            ebugs[r["club"]].append(r["name"])
    gp0, gs0 = firsts(careers, js("goalies-data.js"))
    data = {"asOf": careers["asOf"], "gp0": gp0, "gs0": gs0, "ebugs": ebugs}
    (HERE / "goalie-firsts-data.js").write_text("/* Goalies with no NHL game (gp0) or no NHL start (gs0), and each club's emergency goalies, by build_goalie_firsts.py. */\n"
                                                f"window.GOALIE_FIRSTS = {json.dumps(data, ensure_ascii=False, separators=(',', ':'))};\n", encoding="utf-8")
    print(f"{len(gp0)} goalies with no NHL game, {len(gs0)} with no NHL start, emergency goalies for {len(ebugs)} clubs")


if __name__ == "__main__":
    main()
