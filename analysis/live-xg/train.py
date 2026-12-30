"""Train a stronger expected goals model for the Live Goalie Tracker on Goldy's 3090, and test it fairly against the one the site uses.

  python analysis/live-xg/train.py --cache D:/nhl-pbp          (pulls eleven seasons once, then trains; needs: pip install xgboost numpy)
  python analysis/live-xg/train.py --selftest                  (made-up shots, no downloads)

The new model is boosted trees: the same shot facts as today's model, plus the exact spot and what happened just before the shot
(how many seconds earlier, how far away, what it was). Every test season is judged by models trained only on the seasons before it, and
today's formula is refitted the same way, so neither one has seen the answers. Lower log loss is better.
Writes xg-trees.json (the trees, small enough for the page) and results.json to --out. It changes nothing on the site:
switch the tracker and the daily job together, and only if the new model wins every test season.
"""
import argparse, gzip, json, math, random, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import xgboost as xgb

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import build_impact as site  # noqa: E402  the site's own reading of a game and its model's features

SEASONS, TEST = list(range(2015, 2026)), [2023, 2024, 2025]
KINDS = ["faceoff", "hit", "giveaway", "takeaway", "shot-on-goal", "missed-shot", "blocked-shot", "stoppage"]
NAMES = ["x", "y", "dist", "ang", "sh", "df", "sd", "period", "sec", "reb", "rush", "cross"] + [f"t_{t}" for t in site.TYPES] \
    + ["gap", "move", "speed", "px", "py", "same"] + [f"k_{k}" for k in KINDS]


def fetch(gid, cache):
    path = cache / f"{gid}.json.gz"
    if path.exists():
        return json.loads(gzip.decompress(path.read_bytes()))
    time.sleep(0.25)
    try:
        d = site.get(f"{site.API}/gamecenter/{gid}/play-by-play")
    except Exception as e:  # a game number that was never played
        return None if getattr(e, "code", 0) == 404 else print("skipped", gid, e)
    part = path.with_suffix(".part"); part.write_bytes(gzip.compress(json.dumps(d).encode())); part.replace(path)
    return d


def before(pbp, shots):
    """The event before each of read_game's shots: [seconds earlier, feet away, feet a second, its x, its y, same team, kind]."""
    hid, out, prev, want = pbp["homeTeam"]["id"], [], None, iter(shots)
    s = next(want, None)
    for play in pbp.get("plays", []):
        b, prev = prev, play
        if s is None:
            break
        d, n, t = play.get("details") or {}, (play.get("periodDescriptor") or {}).get("number"), site.secs(play.get("timeInPeriod"))
        if play.get("typeDescKey") not in ("shot-on-goal", "goal") or (play.get("periodDescriptor") or {}).get("periodType") == "SO" \
                or n != s["p"] or t is None or (n - 1) * 1200 + t != s["s"] or d.get("goalieInNetId") != s["g"] or d.get("xCoord") is None \
                or d.get("yCoord") is None or abs(d["xCoord"]) != abs(s["x"]) or abs(d["yCoord"]) != abs(s["y"]):
            continue
        row = [math.nan] * 6 + [""]
        if b and (b.get("periodDescriptor") or {}).get("number") == n:
            bd, t0 = b.get("details") or {}, site.secs(b.get("timeInPeriod"))
            gap = t - t0 if t0 is not None else math.nan
            row[0], row[6] = min(gap, 60) if gap >= 0 else math.nan, b.get("typeDescKey", "")
            if bd.get("eventOwnerTeamId") is not None:
                row[5] = float(bd["eventOwnerTeamId"] == d.get("eventOwnerTeamId"))
            if bd.get("xCoord") is not None and bd.get("yCoord") is not None:
                f = 1 if (d["xCoord"] == s["x"] and d["yCoord"] == s["y"]) else -1
                px, py = bd["xCoord"] * f, bd["yCoord"] * f
                row[3], row[4], row[1] = px, py, math.hypot(px - s["x"], py - s["y"])
                if gap >= 0:
                    row[2] = row[1] / max(gap, 1)
        out.append(row); s = next(want, None)
    if s is not None:
        raise ValueError(f"game {pbp['id']}: shots and plays don't line up")
    return out


def rows(shots, prior):
    out = []
    for s, b in zip(shots, prior):
        dx = 89 - s["x"]
        out.append([s["x"], abs(s["y"]), math.hypot(dx, s["y"]), math.degrees(math.atan2(abs(s["y"]), dx)), s["sh"], s["df"], max(-3, min(3, s["sd"])), min(s["p"], 4), s["s"] % 1200,
                    s["reb"], s["rush"], s["cross"]] + [float(s["t"] == t) for t in site.TYPES]
                   # the earlier spot is measured from the shooter's side of the ice, so left and right are one
                   + b[:4] + [b[4] * (1 if s["y"] >= 0 else -1), b[5]] + [float(b[6] == k) for k in KINDS])
    return out


def load(cache, workers):
    cache.mkdir(parents=True, exist_ok=True)
    X, B, y, S = [], [], [], []
    for season in SEASONS:
        ids = [f"{season}02{n:04d}" for n in range(1, 1354)]
        with ThreadPoolExecutor(workers) as ex:
            for pbp in ex.map(lambda g: fetch(g, cache), ids):
                if not pbp or pbp.get("gameState") not in ("OFF", "FINAL"):
                    continue
                shots = site.read_game(pbp)["shots"]
                X += rows(shots, before(pbp, shots)); B += [site.features(s) for s in shots]; y += [s["goal"] for s in shots]; S += [season] * len(shots)
        print(season, len(y), "shots so far", flush=True)
    return np.array(X, "f4"), np.array(B, "f8"), np.array(y, "f8"), np.array(S)


def logit_fit(X, y, ridge=1.0):
    """Today's formula, refitted: plain logistic regression by Newton steps."""
    A = np.c_[np.ones(len(X)), X]; w = np.zeros(A.shape[1]); w[0] = math.log(y.mean() / (1 - y.mean())); R = np.eye(len(w)) * ridge; R[0, 0] = 0
    for _ in range(30):
        p = 1 / (1 + np.exp(-A @ w)); step = np.linalg.solve((A * (p * (1 - p))[:, None]).T @ A + R, A.T @ (y - p) - R @ w); w += step
        if abs(step).max() < 1e-7:
            break
    return lambda Z: 1 / (1 + np.exp(-np.c_[np.ones(len(Z)), Z] @ w))


def score(p, y):
    p = np.clip(p, 1e-6, 1 - 1e-6); _, inv, n = np.unique(p, return_inverse=True, return_counts=True)
    rank = (np.cumsum(n) - (n - 1) / 2)[inv]; pos = y.sum()
    order = np.array_split(np.argsort(p), 10)
    return {"log_loss": round(float(-(y * np.log(p) + (1 - y) * np.log(1 - p)).mean()), 5), "auc": round(float((rank[y == 1].sum() - pos * (pos + 1) / 2) / (pos * (len(y) - pos))), 4),
            "expected": round(float(p.sum()), 1), "goals": int(pos), "tenths": [[round(float(p[o].mean()), 4), round(float(y[o].mean()), 4)] for o in order]}


def settings(device, depth, child):
    return {"objective": "binary:logistic", "eval_metric": "logloss", "tree_method": "hist", "device": device, "max_depth": depth, "min_child_weight": child, "eta": 0.05, "subsample": 0.8, "colsample_bytree": 0.7, "lambda": 5, "seed": 7}


def boost(X, y, params, rounds):
    return xgb.train(params, xgb.DMatrix(X, y, feature_names=NAMES), rounds)


def export(model, path, X):
    """Each tree as [feature, cut, left, right, missing goes left] or a leaf value; read back here to prove the file gives the same answers."""
    ix = {n: i for i, n in enumerate(NAMES)}

    def walk(n):
        if "leaf" in n:
            return round(n["leaf"], 5)
        kid = {c["nodeid"]: c for c in n["children"]}
        return [ix[n["split"]], float(np.float32(n["split_condition"])), walk(kid[n["yes"]]), walk(kid[n["no"]]), int(n["missing"] == n["yes"])]
    base = json.loads(model.save_config())["learner"]["learner_model_param"]["base_score"]; base = float(str(base).strip("[]"))
    trees = [walk(json.loads(t)) for t in model.get_dump(dump_format="json")]
    path.write_text(json.dumps({"names": NAMES, "base": math.log(base / (1 - base)), "trees": trees}, separators=(",", ":")))

    def run(t, r):
        while isinstance(t, list):
            v = float(r[t[0]]); t = t[2] if (t[4] if math.isnan(v) else v < t[1]) else t[3]
        return t
    got = [1 / (1 + math.exp(-(math.log(base / (1 - base)) + sum(run(t, r) for t in trees)))) for r in X]
    worst = float(np.abs(np.array(got) - model.predict(xgb.DMatrix(X, feature_names=NAMES))).max())
    if worst > 0.002:
        raise SystemExit(f"xg-trees.json doesn't match the model (off by {worst:.4f})")
    return worst


def made_up(n=700):
    """Games with the feed's own shape, where a goal is likelier up close and straight after a pass across."""
    rnd, games = random.Random(3), []
    for g in range(n):
        plays, hs, as_ = [], 0, 0
        for p in (1, 2, 3):
            t = 0
            while (t := t + rnd.randint(1, 45)) < 1200:
                own, x, y = rnd.choice((1, 2)), rnd.randint(30, 88), rnd.randint(-40, 40); f = 1 if own == 1 else -1
                per = {"periodDescriptor": {"number": p, "periodType": "REG"}, "homeTeamDefendingSide": "left", "situationCode": "1551"}
                quick = rnd.random() < .3
                plays.append({**per, "typeDescKey": rnd.choice(KINDS[:7]), "timeInPeriod": f"{t // 60}:{t % 60:02d}", "details": {"eventOwnerTeamId": own, "xCoord": x * f, "yCoord": (-y if quick else rnd.randint(-40, 40)) * f}})
                t2 = min(t + (1 if quick else rnd.randint(5, 20)), 1199)
                goal = rnd.random() < 1 / (1 + math.exp(1.2 + math.hypot(89 - x, y) / 14 - (1.6 if quick and abs(y) > 8 else 0)))
                hs += goal and own == 1; as_ += goal and own == 2
                plays.append({**per, "typeDescKey": "goal" if goal else "shot-on-goal", "timeInPeriod": f"{t2 // 60}:{t2 % 60:02d}", "details": {"eventOwnerTeamId": own, "goalieInNetId": 30 + own, "xCoord": x * f, "yCoord": y * f, "shotType": rnd.choice(site.TYPES), "homeScore": hs, "awayScore": as_}}); t = t2
        games.append((2015 + g % 11, {"id": g, "homeTeam": {"id": 1, "abbrev": "AAA"}, "awayTeam": {"id": 2, "abbrev": "BBB"}, "plays": plays}))
    X, B, y, S = [], [], [], []
    for season, pbp in games:
        shots = site.read_game(pbp)["shots"]; X += rows(shots, before(pbp, shots)); B += [site.features(s) for s in shots]; y += [s["goal"] for s in shots]; S += [season] * len(shots)
    return np.array(X, "f4"), np.array(B, "f8"), np.array(y, "f8"), np.array(S)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--cache", type=Path); ap.add_argument("--out", type=Path, default=Path("live-xg-out")); ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--device", default="cuda"); ap.add_argument("--selftest", action="store_true"); a = ap.parse_args()
    if not a.selftest and not a.cache:
        ap.error("--cache is needed")
    X, B, y, S = made_up() if a.selftest else load(a.cache, a.workers)
    a.out.mkdir(parents=True, exist_ok=True)
    # the settings are chosen on the season before the first test season, so the test seasons stay unseen
    tune, best = TEST[0] - 1, None
    for depth, child in [(4, 50), (6, 100)] if a.selftest else [(3, 50), (4, 50), (5, 100), (6, 100), (7, 200)]:
        tr, va = S < tune, S == tune
        m = xgb.train(settings(a.device, depth, child), xgb.DMatrix(X[tr], y[tr], feature_names=NAMES), 150 if a.selftest else 1200, [(xgb.DMatrix(X[va], y[va], feature_names=NAMES), "v")], early_stopping_rounds=50, verbose_eval=False)
        print("depth", depth, "log loss", round(m.best_score, 5), "trees", m.best_iteration + 1, flush=True)
        if best is None or m.best_score < best[0]:
            best = (m.best_score, depth, child, m.best_iteration + 1)
    _, depth, child, rounds = best; params, res = settings(a.device, depth, child), {}
    for t in TEST:
        tr, te = S < t, S == t
        res[t] = {"shots": int(te.sum()), "today": score(logit_fit(B[tr], y[tr])(B[te]), y[te]), "new": score(boost(X[tr], y[tr], params, rounds).predict(xgb.DMatrix(X[te], feature_names=NAMES)), y[te])}
        print(t, {k: (v["log_loss"], v["auc"]) for k, v in res[t].items() if k != "shots"}, flush=True)
    wins = sum(r["new"]["log_loss"] < r["today"]["log_loss"] for r in res.values())
    final = boost(X, y, params, rounds)
    off = export(final, a.out / "xg-trees.json", X[np.random.default_rng(1).choice(len(X), 400, replace=False)])
    gain = final.get_score(importance_type="total_gain"); top = sorted(gain, key=gain.get, reverse=True)[:12]
    (a.out / "results.json").write_text(json.dumps({"depth": depth, "trees": rounds, "shots": len(y), "wins": f"{wins} of {len(TEST)}", "tests": res, "most used": top}, indent=1))
    print(f"New model better in {wins} of {len(TEST)} test seasons. xg-trees.json {(a.out / 'xg-trees.json').stat().st_size // 1024} KB, matches the model to {off:.5f}. Most used: {', '.join(top[:6])}")


if __name__ == "__main__":
    main()
