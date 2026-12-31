"""Checks that live-read.js reads a game exactly as build_impact.py does, on 200 made-up games. Needs node.  python3 test_live_read.py"""
import json
import random
import subprocess
from build_impact import load_trees, read_game, xg

random.seed(7)
TREES = load_trees()
KINDS = ["shot-on-goal"] * 5 + ["goal", "missed-shot", "blocked-shot", "faceoff", "hit", "giveaway", "stoppage"]


def made_up(i):
    plays, hs, aw = [], 0, 0
    for per in range(1, random.choice([4, 5, 6])):
        t = 0
        while (t := t + random.choice([1, 2, 3, 4, 9, 40, 90])) < (1200 if per < 4 else 300):
            kind, own = random.choice(KINDS), random.choice([1, 2])
            d = {"eventOwnerTeamId": own, "xCoord": random.randint(-99, 99), "yCoord": random.randint(-42, 42), "shotType": random.choice(["wrist", "snap", "slap", "tip-in", "poke", None])}
            if random.random() > .04:
                d["goalieInNetId"] = 20 if own == 1 else random.choice([10, 10, 10, 11])
            if random.random() < .03:
                del d["xCoord"]
            if kind == "goal":
                hs, aw = hs + (own == 1), aw + (own == 2)
                d.update(homeScore=hs, awayScore=aw)
            plays.append({"typeDescKey": kind, "periodDescriptor": {"number": per, "periodType": "SO" if per == 5 else "OT" if per == 4 else "REG"}, "timeInPeriod": f"{t // 60:02d}:{t % 60:02d}",
                          "homeTeamDefendingSide": random.choice(["left", "right", None]), "situationCode": random.choice(["1551", "1541", "1451", "1331", "0651", None]), "details": d})
    spots = [{"playerId": p, "teamId": t, "positionCode": "G", "sweaterNumber": p, "firstName": {"default": "A"}, "lastName": {"default": str(p)}} for p, t in [(10, 1), (11, 1), (20, 2)]]
    return {"id": i, "homeTeam": {"id": 1, "abbrev": "HOM"}, "awayTeam": {"id": 2, "abbrev": "AWY"}, "rosterSpots": spots, "plays": plays}


games = [made_up(i) for i in range(200)]
js = """require('./live-read.js');const{m,g}=JSON.parse(require('fs').readFileSync(0));
console.log(JSON.stringify(g.map(p=>{const r=LIVE_READ.game(p);return[r.goalies,r.shots.filter(s=>s.x!=null).map(s=>({...s,xg:LIVE_READ.xg(s,m)}))]})))"""
out = json.loads(subprocess.run(["node", "-e", js], input=json.dumps({"m": TREES, "g": games}), capture_output=True, text=True, check=True).stdout)
n = 0
for p, (goalies, shots) in zip(games, out):
    want = read_game(p)
    assert len(want["shots"]) == len(shots), p["id"]
    for a, b in zip(want["shots"], shots):
        b.pop("by", None); b.pop("clip", None); assert abs(xg(a, TREES) - b.pop("xg")) < 1e-9 and a == b, (p["id"], a, b)
        n += 1
    assert all(goalies[str(k)]["name"] == v["name"] and goalies[str(k)]["team"] == v["team"] for k, v in want["goalies"].items())
print(f"live-read.js agrees with build_impact.py on {n} shots")
