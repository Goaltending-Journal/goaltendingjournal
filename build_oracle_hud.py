"""Goalie Oracle HUD data (Goldy's League Strip pick, 2026-12-16) -> oracle-hud-data.js.

Reads this season's Natural Stat Trick all-situations file (data/nst/, saved each morning by fetch_nst.py) and the NHL
snapshot in goalies-data.js (ids, clubs, records, catches), and writes one row for every goalie who has played this season:
GSAx (expected goals against minus goals against), GSAA, GSAR, high-, medium- and low-danger save % and the shots behind them
(hd/hdn, md/mdn, ld/ldn), and the workload: minutes (toi), shots, rebound and rush attempts against per 60 (sa60, reb60, rush60),
expected goals per shot (xgs) and average shot distance in feet (dist). None where there is nothing to divide.

`goalies` holds those with 150+ shots faced, with percentiles; `more` holds everyone else (Goldy, 2026-12-26: "include
everyone"), same fields but no percentiles, because a rank on a handful of shots says nothing.

`days` and each goalie's `h` hold GSAx on every saved day (up to 60), for the trend line in the Goalie Oracle.

GSAR and WAR, goals saved and wins above replacement, are our own construction (NST has neither). Replacement level is the
pooled GSAx per shot of every goalie outside the top 64 by shots faced (two per club); GSAR is a goalie's GSAx minus what
that group would have on the same number of shots. WAR = GSAR / goals per win. Goals per win follows from the Pythagorean win
formula: 2 x league goals a game / 2.022, the exponent HockeyStats publishes (hockeystats.com/methodology/war); empty-net and
shootout goals are not in it. Both stay None until the replacement group has faced 200 shots. The page reads `repx` (their
GSAx per shot), `gpg` (league goals a game) and `gpw` (goals per win).

Movers: each run adds today's line per goalie to data/oracle/gsax-history.csv, and hot/cold streaks, climbers and fallers
(among the goalies shown, ranked by GSAx) compare today with the newest day at least seven days back. Gear comes from data/oracle/gear.csv, our own list
(Goldy 2026-12-16: never copied from GearGeek or other sites whose terms forbid it), one row per goalie and item with a
source note. Data courtesy of Natural Stat Trick.
"""
import csv
import json
import os
import re
import unicodedata
from datetime import date, datetime, timedelta

ROOT = os.path.dirname(os.path.abspath(__file__))
MIN_SA = 150
REPLACEMENT_RANK = 64      # goalies outside the top 64 by shots faced set replacement level
MIN_REPLACEMENT_SA = 200   # fewer shots than this and replacement level is not worth stating
PYTHAGOREAN = 2.022        # win-percentage exponent, from HockeyStats' published WAR method
KEEP_DAYS = 60
HIST = os.path.join(ROOT, "data", "oracle", "gsax-history.csv")
GEAR = os.path.join(ROOT, "data", "oracle", "gear.csv")
HIST_COLS = ["date", "name", "team", "gp", "sa", "ga", "xga"]


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def load_nst():
    summ = json.load(open(os.path.join(ROOT, "data", "nst", "summary.json")))
    path = os.path.join(ROOT, "data", "nst", summ["files"]["all"]["file"])
    rows = list(csv.DictReader(open(path, encoding="utf-8")))
    day = summ["fetched_at"][:10]
    return rows, summ["season"].replace("-", ""), day


def load_nhl():
    src = open(os.path.join(ROOT, "goalies-data.js"), encoding="utf-8").read()
    data = json.loads(src[src.index("{"):src.rindex("}") + 1])
    norm = lambda s: re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())   # Meriläinen = Merilainen
    return {norm(g["name"]): g for g in data["goalies"]}, norm


def per(a, b, scale=1, digits=2):
    return round(scale * a / b, digits) if a is not None and b else None


def pct_ranks(goalies, key):
    vals = sorted(g[key] for g in goalies if g[key] is not None)
    for g in goalies:
        g["p_" + key] = round(100 * sum(v <= g[key] for v in vals) / len(vals)) if g[key] is not None else None


def update_history(rows, day):
    hist = list(csv.DictReader(open(HIST, encoding="utf-8"))) if os.path.exists(HIST) else []
    hist = [h for h in hist if h["date"] != day]
    for r in rows:
        hist.append({"date": day, "name": r["Player"], "team": r["Team"], "gp": r["GP"], "sa": r["Shots Against"],
                     "ga": r["Goals Against"], "xga": r["xG Against"]})
    cutoff = (date.fromisoformat(day) - timedelta(days=KEEP_DAYS)).isoformat()
    hist = sorted((h for h in hist if h["date"] >= cutoff), key=lambda h: (h["date"], h["name"]))
    os.makedirs(os.path.dirname(HIST), exist_ok=True)
    with open(HIST, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=HIST_COLS)
        w.writeheader()
        w.writerows(hist)
    return hist


def movers(hist, day, names, club):
    days = sorted({h["date"] for h in hist})
    back = [d for d in days if d <= (date.fromisoformat(day) - timedelta(days=7)).isoformat()]
    if not back:
        return None
    since = back[-1]
    at = lambda d: {h["name"]: h for h in hist if h["date"] == d}
    now, then = at(day), at(since)
    gsax = lambda h: num(h["xga"]) - num(h["ga"])
    rank = lambda snap: {n: i + 1 for i, n in enumerate(sorted((n for n in names if n in snap), key=lambda n: -gsax(snap[n])))}
    rn, ro = rank(now), rank(then)
    out = []
    for n in names:
        if n in now and n in then:
            out.append({"n": n, "t": club[n], "d": round(gsax(now[n]) - gsax(then[n]), 2),
                        "gp": int(num(now[n]["gp"]) - num(then[n]["gp"])), "rk": ro[n] - rn[n]})
    played = [o for o in out if o["gp"] >= 2]
    return {"since": since,
            "hot": sorted(played, key=lambda o: -o["d"])[:3], "cold": sorted(played, key=lambda o: o["d"])[:3],
            "up": [o for o in sorted(out, key=lambda o: -o["rk"]) if o["rk"] > 0][:3],
            "down": [o for o in sorted(out, key=lambda o: o["rk"]) if o["rk"] < 0][:3]}


def load_gear():
    gear = {}
    if os.path.exists(GEAR):
        for r in csv.DictReader(open(GEAR, encoding="utf-8")):
            if r.get("name") and r.get("item") and r.get("gear"):
                gear.setdefault(r["name"], {"items": [], "src": r.get("source", ""), "checked": r.get("checked", "")})
                gear[r["name"]]["items"].append([r["item"], r["gear"]])
    return gear


def main():
    rows, season, day = load_nst()
    nhl, norm = load_nhl()
    sk = f"{season[:4]}-{season[6:]}"
    srt = sorted(rows, key=lambda r: -num(r["Shots Against"]))
    league_sv = 1 - sum(num(r["Goals Against"]) for r in rows) / sum(num(r["Shots Against"]) for r in rows)
    rep = srt[REPLACEMENT_RANK:]
    rep_sa = sum(num(r["Shots Against"]) for r in rep)
    rep_gsax = sum(num(r["xG Against"]) - num(r["Goals Against"]) for r in rep) / rep_sa if rep_sa >= MIN_REPLACEMENT_SA else None
    goals_game = 2 * 60 * sum(num(r["Goals Against"]) for r in rows) / sum(num(r["TOI"]) for r in rows)   # both teams
    goals_win = 2 * goals_game / PYTHAGOREAN
    gear = load_gear()
    goalies, more, club = [], [], {}
    for r in rows:
        sa = num(r["Shots Against"]) or 0
        ga, xga = num(r["Goals Against"]), num(r["xG Against"])
        gsar = xga - ga - rep_gsax * sa if rep_gsax is not None else None
        b = nhl.get(norm(r["Player"]), {})
        s = b.get("seasons", {}).get(sk, {})
        club[r["Player"]] = b.get("team") or r["Team"]      # the NHL's code (TBL, not T.B) and the latest club after a trade
        g = {"n": r["Player"], "id": b.get("id"), "t": club[r["Player"]], "c": b.get("catches"), "gp": int(r["GP"]), "sa": int(sa), "ga": int(ga),
             "w": s.get("w"), "l": s.get("l"), "otl": s.get("otl"),
             "gsax": round(xga - ga, 2), "gsaa": num(r["GSAA"]), "gsar": round(gsar, 2) if gsar is not None else None,
             "war": round(gsar / goals_win, 2) if gsar is not None else None,
             "hd": num(r["HDSV%"]), "md": num(r["MDSV%"]), "hdn": int(num(r["HD Shots Against"]) or 0), "mdn": int(num(r["MD Shots Against"]) or 0),
             "ld": num(r["LDSV%"]), "ldn": int(num(r["LD Shots Against"]) or 0)}
        toi = num(r["TOI"])                                # minutes
        g.update(toi=round(toi, 1) if toi is not None else None, sa60=per(sa, toi, 60), xgs=per(xga, sa, 1, 4),
                 reb60=per(num(r["Rebound Attempts Against"]), toi, 60), rush60=per(num(r["Rush Attempts Against"]), toi, 60),
                 dist=num(r["Avg. Shot Distance"]))
        if r["Player"] in gear:
            g["gear"] = gear[r["Player"]]
        (goalies if sa >= MIN_SA else more).append(g)
    for k in ("gsax", "gsaa", "gsar", "war", "hd", "md"):
        pct_ranks(goalies, k)
    goalies.sort(key=lambda g: -g["gsax"])
    more.sort(key=lambda g: -g["sa"])
    hist = update_history(rows, day)
    days = sorted({h["date"] for h in hist})           # the GSAx trend line: one value per saved day, None before a goalie's first game
    snap = {(h["name"], h["date"]): round(num(h["xga"]) - num(h["ga"]), 1) for h in hist}
    for g in goalies + more:
        g["h"] = [snap.get((g["n"], d)) for d in days]
    out = {"asOf": day, "days": days, "season": season, "lg": round(league_sv, 4), "repx": round(rep_gsax, 5) if rep_gsax is not None else None,
           "gpg": round(goals_game, 2), "gpw": round(goals_win, 2), "minSA": MIN_SA,
           "goalies": goalies, "more": more, "movers": movers(hist, day, [g["n"] for g in goalies], club)}
    with open(os.path.join(ROOT, "oracle-hud-data.js"), "w", encoding="utf-8") as f:
        f.write("/* Goalie Oracle HUD data, built by build_oracle_hud.py from data/nst (Data courtesy of Natural Stat Trick),\n"
                "   goalies-data.js and data/oracle/. GSAR and WAR are our own construction. */\n")
        f.write("window.ORACLE_HUD = " + json.dumps(out, separators=(",", ":")) + ";\n")
    print(f"Oracle HUD: {len(goalies)} goalies with {MIN_SA}+ shots and {len(more)} more, {goals_win:.2f} goals per win, movers since "
          f"{out['movers']['since'] if out['movers'] else 'none yet'}")


if __name__ == "__main__":
    main()
