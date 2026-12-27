"""Super Grid data (Goldy, 2026-12-27: "puts EVERYTHING into this database") -> super-grid-data.js.

One row for every goalie with an NHL game this season and one column for every number the site holds, from the files the
daily job has already written, so this runs last and downloads nothing:

  data/nst/            Natural Stat Trick, all situations and 5v5 (GSAA, expected goals, danger levels, shot distance)
  oracle-hud-data.js   WAR, GSAR and the daily GSAx history
  impact-data.js       Impact GSAx and GSAx by game situation
  data/impact/*.jsonl  every shot on goal with its period, venue, score, rebound and rush flags
  goal-map-data.js     strength, shot type and game-by-game lines
  goalies-uncertainty-data.js, goalies-data.js, goalie-careers-data.js

`cols` describes each column: key, group, header, full name, format, better (1 higher, -1 lower, 0 neither: no color) and,
for rates, the key of the count behind it. `rows` holds the values in that order. Ranks are worked out in the browser.
"""
import csv
import json
import os
from collections import defaultdict

from build_oracle_hud import ROOT, load_nhl, load_nst, num, per

MIN_SA = 150    # goalies below this keep their numbers but get no rank or color, as in the Goalie Oracle
MIN_N = 25      # a save % on fewer shots than this gets no rank or color
SHOT_TYPES = [("wrist", "Wrist", ["wrist"]), ("snap", "Snap", ["snap"]), ("slap", "Slap", ["slap"]), ("back", "Backhand", ["backhand"]),
              ("tip", "Tips", ["tip-in", "deflected"]), ("wrap", "Wraparound", ["wrap-around"])]
SITUATIONS = [("pk", "Penalty Kill", "Penalty Kill"), ("late", "Close Late", "Close Game, 3rd Period or Overtime"), ("early", "Close Early", "Close Game, 1st or 2nd Period"),
              ("two", "Two-Goal", "Two-Goal Game"), ("blowout", "Blowout", "Game Decided by Three Goals or More")]


def js(name):
    """The object a data file assigns to window.X."""
    src = open(os.path.join(ROOT, name), encoding="utf-8").read()
    at = src.index("= {") if "= {" in src else src.index("={")
    return json.JSONDecoder().raw_decode(src[src.index("{", at):])[0]


COLS = []


def col(key, group, head, name, fmt="i", better=0, n=None):
    COLS.append({"k": key, "g": group, "t": head, "n": name, "f": fmt, "b": better, **({"c": n} if n else {})})


def columns():
    V, Q, F, S, G, P, D, W, R, Z, B, C, I = ("Value", "Shot Quality", "5v5", "Strength", "Game State", "Period and Venue", "Shot Type", "Workload", "Form",
                                             "Sample Size", "Basics", "Career", "Bio")
    col("war", V, "WAR", "Wins Above Replacement", "s2", 1)
    col("gsax", V, "GSAx", "Goals Saved Above Expected", "s2", 1)
    col("gsaa", V, "GSAA", "Goals Saved Above Average", "s2", 1)
    col("gsar", V, "GSAR", "Goals Saved Above Replacement", "s2", 1)
    col("imp", V, "Impact", "Impact Goals Saved Above Expected", "s2", 1)
    col("gsax60", V, "GSAx/60", "Goals Saved Above Expected per 60 Minutes", "s2", 1)
    col("gsaa60", V, "GSAA/60", "Goals Saved Above Average per 60 Minutes", "s2", 1)
    col("xga", Q, "xGA", "Expected Goals Against", "2")
    col("xgs", Q, "xG/Shot", "Expected Goals per Shot", "3")
    col("xsv", Q, "xSV%", "Expected Save %", "p")
    col("dsv", Q, "SV% − xSV%", "Save % Above Expected", "d", 1)
    for d, t in (("hd", "High"), ("md", "Medium"), ("ld", "Low")):
        u = d.upper()
        col(d + "sv", Q, u + "SV%", f"{t} Danger Save %", "p", 1, d + "sa")
        col(d + "gsaa", Q, u + " GSAA", f"{t} Danger Goals Saved Above Average", "s2", 1)
        col(d + "sa", Q, u + " SA", f"{t} Danger Shots Against")
        col(d + "ga", Q, u + " GA", f"{t} Danger Goals Against")
    col("rebsv", Q, "Rebound SV%", "Save % on Rebounds", "p", 1, "rebn")
    col("rebn", Q, "Rebound SA", "Rebound Shots Against")
    col("rushsv", Q, "Rush SV%", "Save % on Rush Shots", "p", 1, "rushn")
    col("rushn", Q, "Rush SA", "Rush Shots Against")
    col("sdist", Q, "Shot Dist.", "Average Shot Distance in Feet", "1")
    col("gdist", Q, "Goal Dist.", "Average Goal Distance in Feet", "1")
    col("esv", F, "SV%", "5v5 Save %", "p", 1, "esa")
    col("egsaa", F, "GSAA", "5v5 Goals Saved Above Average", "s2", 1)
    col("egsax", F, "GSAx", "5v5 Goals Saved Above Expected", "s2", 1)
    col("exga", F, "xGA", "5v5 Expected Goals Against", "2")
    for d, t in (("hd", "High"), ("md", "Medium"), ("ld", "Low")):
        col("e" + d, F, d.upper() + "SV%", f"5v5 {t} Danger Save %", "p", 1, "e" + d + "sa")
    col("ehdsa", F, "HD SA", "5v5 High Danger Shots Against")
    col("emdsa", F, "MD SA", "5v5 Medium Danger Shots Against")
    col("eldsa", F, "LD SA", "5v5 Low Danger Shots Against")
    col("esa", F, "SA", "5v5 Shots Against")
    col("ega", F, "GA", "5v5 Goals Against")
    col("ppsv", S, "vs. PP SV%", "Save % Against the Power Play", "p", 1, "ppn")
    col("ppn", S, "vs. PP SA", "Shots Against on the Power Play")
    col("shsv", S, "vs. SH SV%", "Save % Against Short-Handed Shots", "p", 1, "shn")
    col("shn", S, "vs. SH SA", "Short-Handed Shots Against")
    col("opsv", S, "4v4/3v3 SV%", "Save % at 4v4 and 3v3", "p", 1, "opn")
    col("opn", S, "4v4/3v3 SA", "Shots Against at 4v4 and 3v3")
    for k, t, name in SITUATIONS:
        col("s_" + k, G, t, f"Goals Saved Above Expected: {name}", "s1", 1)
    for k, t, name in (("tied", "Tied SV%", "Save % With the Score Tied"), ("lead", "Leading SV%", "Save % With the Lead"), ("trail", "Trailing SV%", "Save % While Trailing")):
        col(k + "sv", G, t, name, "p", 1, k + "n")
        col(k + "n", G, t.replace("SV%", "SA"), name.replace("Save %", "Shots Against"))
    for k, t, name in (("p1", "1st", "the 1st Period"), ("p2", "2nd", "the 2nd Period"), ("p3", "3rd", "the 3rd Period"), ("ot", "OT", "Overtime")):
        col(k + "sv", P, t + " SV%", "Save % in " + name, "p", 1, k + "n")
        col(k + "n", P, t + " SA", "Shots Against in " + name)
    for k, t in (("home", "Home"), ("road", "Road")):
        col(k + "sv", P, t + " SV%", f"Save % {'at Home' if k == 'home' else 'on the Road'}", "p", 1, k + "n")
        col(k + "n", P, t + " SA", f"Shots Against {'at Home' if k == 'home' else 'on the Road'}")
    for k, t, _ in SHOT_TYPES:
        col(k + "sv", D, t + " SV%", f"Save % on {'Tips and Deflections' if k == 'tip' else t + ' Shots' if k != 'wrap' else 'Wraparounds'}", "p", 1, k + "n")
        col(k + "n", D, t + " SA", f"{'Tips and Deflections' if k == 'tip' else t + ' Shots' if k != 'wrap' else 'Wraparounds'} Faced")
    col("sa", W, "SA", "Shots Against")
    col("sa60", W, "SA/60", "Shots Against per 60 Minutes", "1")
    col("xga60", W, "xGA/60", "Expected Goals Against per 60 Minutes", "2")
    col("hd60", W, "HD SA/60", "High Danger Shots Against per 60 Minutes", "1")
    col("reb60", W, "Rebounds/60", "Rebound Attempts Against per 60 Minutes", "1")
    col("rush60", W, "Rush/60", "Rush Attempts Against per 60 Minutes", "1")
    col("toi", W, "TOI", "Time on Ice in Minutes")
    col("busy", W, "35+ SA", "Games With 35 or More Shots Against")
    col("l5sv", R, "Last 5 SV%", "Save % Over the Last 5 Games", "p", 1, "l5n")
    col("l5n", R, "Last 5 SA", "Shots Against Over the Last 5 Games")
    col("l10sv", R, "Last 10 SV%", "Save % Over the Last 10 Games", "p", 1, "l10n")
    col("l10n", R, "Last 10 SA", "Shots Against Over the Last 10 Games")
    col("d7", R, "GSAx 7 Days", "Change in Goals Saved Above Expected Over 7 Days", "s1", 1)
    col("d28", R, "GSAx 4 Weeks", "Change in Goals Saved Above Expected Over 4 Weeks", "s1", 1)
    col("g900", R, ".900+ Games", "Games With a Save % of .900 or Better")
    col("low", R, "SV% Low", "Lowest Likely Save % (90% Range)", "p", 1)
    COLS[-1]["g"] = Z
    col("mid", Z, "True SV%", "Best Estimate of True Save %", "p", 1)
    col("high", Z, "SV% High", "Highest Likely Save % (90% Range)", "p", 1)
    col("err", Z, "GSAx ±", "Goals Saved Above Expected Margin (90% Range)", "1")
    col("sv", B, "SV%", "Save %", "p", 1, "sa")
    col("gaa", B, "GAA", "Goals Against Average", "2", -1)
    for k, t, name in (("gp", "GP", "Games Played"), ("gs", "GS", "Games Started"), ("w", "W", "Wins"), ("l", "L", "Losses"), ("otl", "OTL", "Overtime Losses"), ("so", "SO", "Shutouts"),
                       ("saves", "SV", "Saves"), ("ga", "GA", "Goals Against")):
        col(k, B, t, name)
    for k, t, name in (("cgp", "NHL GP", "Career NHL Games Played"), ("cw", "NHL W", "Career NHL Wins"), ("cso", "NHL SO", "Career NHL Shutouts"), ("cyr", "Seasons", "NHL Seasons, This One Included")):
        col(k, C, t, name)
    col("lgp", C, "Last GP", "Games Played Last Season")
    col("lsv", C, "Last SV%", "Save % Last Season", "p")
    col("lgaa", C, "Last GAA", "Goals Against Average Last Season", "2")
    col("age", I, "Age", "Age")
    col("catch", I, "Catches", "Catching Hand", "t")
    col("ht", I, "Height", "Height", "h")
    col("wt", I, "Weight", "Weight in Pounds")
    col("nat", I, "Nation", "Nationality", "t")
    col("draft", I, "Draft", "NHL Draft", "t")


def shot_splits(season):
    """goalie id -> split key -> [shots, goals], from every shot on goal this season."""
    out = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    with open(os.path.join(ROOT, "data", "impact", season + ".jsonl"), encoding="utf-8") as f:
        for line in f:
            for s in json.loads(line)["shots"]:
                keys = [("p1", "p2", "p3")[s["p"] - 1] if s["p"] < 4 else "ot", "home" if s["home"] else "road",
                        "tied" if s["sd"] == 0 else "lead" if s["sd"] > 0 else "trail"]
                keys += [k for k, flag in (("reb", s["reb"]), ("rush", s["rush"])) if flag]
                keys += [k for k, _, types in SHOT_TYPES if s["t"] in types]
                for k in keys:
                    out[s["g"]][k][0] += 1
                    out[s["g"]][k][1] += s["goal"]
    return out


def main():
    columns()
    rows, season, day = load_nst()
    nhl, norm = load_nhl()
    sk, prev = f"{season[:4]}-{season[6:]}", f"{int(season[:4]) - 1}-{season[2:4]}"
    five = {(r["Player"], r["Team"]): r for r in csv.DictReader(open(os.path.join(ROOT, "data", "nst", f"goalies_{season}_5v5.csv"), encoding="utf-8"))}
    hud, impact, gmap, unc, careers = js("oracle-hud-data.js"), js("impact-data.js"), js("goal-map-data.js"), js("goalies-uncertainty-data.js"), js("goalie-careers-data.js")
    hudg = {g["n"]: g for g in hud["goalies"] + hud["more"]}
    impg = {g[0]: g for g in impact["goalies"]}
    splits = shot_splits(season)
    at = {g[0]: i for i, g in enumerate(gmap["goalies"])}
    strength = defaultdict(lambda: [[0, 0] for _ in range(4)])
    for s in gmap["shots"]:
        strength[s[0]][s[4]][0] += 1
        strength[s[0]][s[4]][1] += s[3]
    ranges, margins = unc["seasons"].get(sk, {}).get("goalies", {}), {g["id"]: g for g in unc["gsax"]["goalies"]}
    cc = {c: i for i, c in enumerate(careers["cols"])}
    sv = lambda n, ga: round(1 - ga / n, 4) if n else None
    out = []
    for r in rows:
        f = lambda k, src=r: num(src.get(k)) if src else None
        b, h = nhl.get(norm(r["Player"]), {}), hudg.get(r["Player"], {})
        gid, e = b.get("id"), five.get((r["Player"], r["Team"]))
        sa, ga, xga, toi = f("Shots Against") or 0, f("Goals Against"), f("xG Against"), f("TOI")
        s, last = b.get("seasons", {}).get(sk, {}), b.get("seasons", {}).get(prev, {})
        v = {"war": h.get("war"), "gsax": h.get("gsax"), "gsaa": f("GSAA"), "gsar": h.get("gsar"), "gsax60": per(xga - ga, toi, 60), "gsaa60": per(f("GSAA"), toi, 60),
             "xga": xga, "xgs": per(xga, sa, 1, 4), "xsv": sv(sa, xga), "dsv": per(xga - ga, sa, 1, 4), "sdist": f("Avg. Shot Distance"), "gdist": f("Avg. Goal Distance"),
             "sa": sa, "ga": ga, "saves": f("Saves"), "sv": sv(sa, ga), "gaa": f("GAA"), "gp": f("GP"), "toi": round(toi),
             "sa60": per(sa, toi, 60, 1), "xga60": per(xga, toi, 60), "hd60": per(f("HD Shots Against"), toi, 60, 1), "reb60": h.get("reb60"), "rush60": h.get("rush60")}
        for d in ("hd", "md", "ld"):
            u = d.upper()
            n, g = f(u + " Shots Against") or 0, f(u + " Goals Against") or 0
            v.update({d + "sa": n, d + "ga": g, d + "sv": sv(n, g), d + "gsaa": f(u + "GSAA")})
            if e:
                n, g = f(u + " Shots Against", e) or 0, f(u + " Goals Against", e) or 0
                v.update({"e" + d + "sa": n, "e" + d: sv(n, g)})
        if e:
            v.update(esa=f("Shots Against", e), ega=f("Goals Against", e), exga=f("xG Against", e), egsaa=f("GSAA", e))
            v.update(esv=sv(v["esa"], v["ega"]), egsax=round(v["exga"] - v["ega"], 2) if v["exga"] is not None else None)
        if gid in impg:
            _, _, _, _, _, plain, imp, sit = impg[gid]
            v["imp"] = imp
            for (k, _, _), (n, g, x) in zip(SITUATIONS, sit):
                v["s_" + k] = round(x - g, 2) if n else None
        for k, (n, g) in splits.get(gid, {}).items():
            v.update({k + "n": n, k + "sv": sv(n, g)})
        if gid in at:
            i = at[gid]
            for k, x in (("pp", 1), ("sh", 2), ("op", 3)):
                n, g = strength[i][x]
                v.update({k + "n": n, k + "sv": sv(n, g)})
            games = gmap["daily"][i]
            for k, m in (("l5", 5), ("l10", 10)):
                if len(games) >= m:
                    n, g = sum(x[1] for x in games[-m:]), sum(x[2] for x in games[-m:])
                    v.update({k + "n": n, k + "sv": sv(n, g)})
            v["busy"] = sum(x[1] >= 35 for x in games)
            v["g900"] = sum(x[1] > 0 and 1 - x[2] / x[1] >= .9 for x in games)
        trend = h.get("h") or []
        for k, back in (("d7", 7), ("d28", 28)):      # history is one value per saved day; the nearest one at least that far back
            old = [x for x, d in zip(trend, hud["days"]) if days_between(d, day) >= back]
            v[k] = round(h["gsax"] - (old[-1] or 0), 1) if old and h.get("gsax") is not None else None
        rng = ranges.get(str(gid))
        if rng:
            v.update(low=rng["lo"], high=rng["hi"], mid=rng["m"])
        if gid in margins:
            v["err"] = margins[gid]["e"]
        v.update({k: s.get(k) for k in ("gs", "w", "l", "otl", "so")}, lgp=last.get("gp"), lsv=last.get("svp"), lgaa=last.get("gaa"))
        nhl_rows = [c for c in careers["goalies"].get(str(gid), []) if c[cc["league"]] == "NHL" and c[cc["type"]] == "season"]
        if nhl_rows:
            total = lambda k: sum(c[cc[k]] or 0 for c in nhl_rows)
            v.update(cgp=total("gp"), cw=total("w"), cso=total("so"), cyr=len({c[cc["season"]] for c in nhl_rows}))
        born = b.get("born")
        v.update(age=years(born, day) if born else None, catch={"L": "Left", "R": "Right"}.get(b.get("catches")), ht=b.get("ht"), wt=b.get("wt"), nat=b.get("nat"), draft=b.get("draft") or None)
        tidy = lambda x: int(x) if isinstance(x, float) and x.is_integer() else x
        out.append([gid, r["Player"], h.get("t") or r["Team"], [tidy(v.get(c["k"])) for c in COLS]])
    out.sort(key=lambda g: g[1])
    data = {"asOf": day, "season": sk, "minSA": MIN_SA, "minN": MIN_N, "cols": COLS, "rows": out}
    with open(os.path.join(ROOT, "super-grid-data.js"), "w", encoding="utf-8") as f:
        f.write("/* Super Grid data, built by build_super_grid.py from the files the daily job writes. Advanced stats: data courtesy of Natural Stat Trick. */\n")
        f.write("window.SUPER_GRID = " + json.dumps(data, separators=(",", ":"), ensure_ascii=False).replace("],[", "],\n[") + ";\n")
    empty = [c["k"] for i, c in enumerate(COLS) if all(g[3][i] is None for g in out)]
    print(f"Super Grid: {len(out)} goalies, {len(COLS)} columns" + (f", empty: {', '.join(empty)}" if empty else ""))


def days_between(a, b):
    from datetime import date
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def years(born, day):
    return int(day[:4]) - int(born[:4]) - (day[5:] < born[5:])


if __name__ == "__main__":
    main()
