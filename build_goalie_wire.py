"""Goalie call-ups, assignments, trades and waiver claims from the NHL transaction wire (Goldy, 2026-12-28).

The wire is one line of text per club and day, read through PuckAPI (https://puckapi.com, get_transactions, 2 credits a page; AHL lines, 5 a page).
A run asks for the last ten days, so a missed day fills itself in; the first run asks for the whole season. Free plan: 500 credits a month.
Needs the key in PUCKAPI_KEY (a repository secret). Without it nothing changes. Never print a reply: the log is public.

Writes goalie-wire-data.js  window.GOALIE_WIRE for the Daily Moves view on NHL Depth Charts (goalie-wire.js):
    moves: [date, club, kind, goalie, NHL id or 0, the other team, 1 if the wire missed it and a game shows it], oldest first
    ahl:   NHL id (or name) -> [record, save %] in the AHL this season, PuckAPI, Mondays and Thursdays
    kind:  up (recalled), down (assigned, loaned), claim (off waivers), trade, sign (an NHL contract, not an extension or an AHL deal); club is the NHL club he belongs to after the move
data/moves/wire-names.csv corrects a name the wire got wrong and the matching below can't catch; wire-fixes.csv adds moves it never posted.

    python build_goalie_wire.py            the daily job
    python build_goalie_wire.py --test     checks the reading of the text, no network
"""
import csv, difflib, json, os, re, sys, unicodedata, urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
OUT = HERE / "goalie-wire-data.js"
START = "2026-09-25"   # the last days of training camp say who began the season where
VERBS = {"Recalled": "up", "Assigned": "down", "Loaned": "down", "Reassigned": "down", "Re-assigned": "down", "Returned": "down", "Claimed": "claim", "Acquired": "trade", "Traded": "trade", "Signed": "sign", "Agreed": "sign"}
NAME = r"[A-Z][\w.'’-]*(?: (?!(?:and|from|to|on|for|off)\b)[A-Z][\w.'’-]*){1,2}"
POS = r"(?:[FDGC]|LW|RW)s?"
norm = lambda s: re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", s.replace("ø", "o").replace("Ø", "O")).encode("ascii", "ignore").decode().lower())


def city(text):
    """The club a place name on the wire means, or nothing when two clubs share it (New York)."""
    t = json.loads((HERE / "team-colours.json").read_text(encoding="utf-8"))["teams"]
    hit = [c for c, k in t.items() if norm(k["name"]).startswith(norm(text))]
    return hit[0] if len(hit) == 1 else ""


def goalies_in(text):
    """The names that follow a G or Gs; a list ends at the next position letter."""
    out = []
    for m in re.finditer(rf"\bGs?\s+({NAME}(?:(?:,? and |, )(?!{POS} |a )(?:{NAME}))*)", text):
        out += [n.strip() for n in re.split(r",? and |, ", m.group(1)) if n.strip()]
    return out


def read(row):
    """One wire row -> [(kind, club, name as written, other team)], in the order the text has them."""
    text, club, other, seen, out = row["description"].replace("(asterisk)", "("), row["team"], row.get("with_team") or "", [], []
    for s in re.split(r"\.\s+(?=[A-Z][a-z-]+ed\b|[A-Z][a-z]+ed\b)", text.rstrip(". ")):
        kind = VERBS.get(s.split(" ", 1)[0])
        names = goalies_in(s)
        seen += names
        if not kind or (kind == "sign" and re.search(r"extension|minor.league|\(AHL\)|\(ECHL\)|AHL contract|tryout", s)):
            continue
        if kind == "sign":
            out += [("sign", club, n, "") for n in names]
            continue
        if kind == "trade":
            got, *gave = re.split(r" in exchange for:? | for:? ", s, maxsplit=1)
            gave = gave[0] if gave else ""
            if s.startswith("Traded"):
                got, gave = gave, got
            at = re.search(r"\b(?:from|with|to) (?:the )?([A-Z][\w.]*(?: [A-Z][\w.]*)*)", s)   # the wire doesn't always pair the two clubs
            other = other or (at and city(at.group(1))) or ""
            out += [("trade", club, n, other) for n in goalies_in(got)] + [("trade", other, n, club) for n in goalies_in(gave) if other]
            continue
        if not names:   # "Assigned Tomkins to Bakersfield", after "Recalled G Matt Tomkins"
            names = [n for n in dict.fromkeys(seen) if re.match(rf"[\w-]+ {re.escape(n.split()[-1])}\b", s)]
        to = re.search(r"\b(?:to|from) ([A-Z][\w./'’-]*(?: [A-Z][\w./'’-]*)*)", s)
        out += [(kind, club, n, to.group(1).rstrip(".") if to else "") for n in names]
    return out


def js(name):
    f = HERE / name
    if not f.exists():
        return {}
    s = re.sub(r"/\*.*?\*/", "", f.read_text(encoding="utf-8"), count=1, flags=re.S)
    return json.JSONDecoder().raw_decode(s[s.index("{", s.index("window.")):])[0]


class Names:
    """Our spelling and NHL id for a name on the wire."""
    def __init__(self, teams, moves, fixes):
        self.by, self.fixes = {}, {(norm(r["wire"]), r["club"]): r["name"] for r in fixes}
        for gs in [*teams.get("depth", {}).values(), *teams.get("nhl", {}).values(), teams.get("ufa", [])]:
            for g in gs:
                if g.get("level") != "EBUG" and (norm(g["name"]) not in self.by or g.get("id")):
                    self.by[norm(g["name"])] = (g["name"], g.get("id") or 0)
        for i, g in moves.get("goalies", {}).items():
            k = norm(g["name"])
            if not self.by.get(k, ("", 0))[1]:
                self.by[k] = ({v[1]: v[0] for v in self.by.values() if v[1]}.get(int(i)) or self.by.get(k, (g["name"],))[0], int(i))   # the depth chart's spelling wins

    def find(self, name, club):
        name = self.fixes.get((norm(name), club), name)
        k = norm(name)
        if k in self.by:
            return self.by[k]
        first, last = norm(name.split()[0]), norm(name.split()[-1])
        same = {v for v in self.by.values() if norm(v[0].split()[-1]) == last and norm(v[0])[:1] == first[:1]}   # Sam and Samuel, Josh and Joshua
        close = {self.by[c] for c in difflib.get_close_matches(k, self.by, 2, .88)} | {v for q, v in self.by.items() if len(q) > 9 and k.startswith(q)}
        hit = same or close
        return next(iter(hit)) if len(hit) == 1 else (name, 0)


def call(tool, key, **body):
    """Every page of one PuckAPI tool."""
    rows, off = [], 0
    for _ in range(12):
        req = urllib.request.Request(f"https://mcp.puckapi.com/v1/{tool}", data=json.dumps({**body, "offset": off}).encode(), method="POST",
                                     headers={"x-api-key": os.environ["PUCKAPI_KEY"].strip(), "Content-Type": "application/json", "User-Agent": "grp-goalie-stats"})
        with urllib.request.urlopen(req, timeout=60) as r:
            d, left = json.load(r)["data"], r.headers.get("x-credits-remaining")
        rows += d[key]
        off = d.get("next_offset")
        if off is None:
            print(f"{tool}: {len(rows)} rows; {left} credits left this month")
            return rows
    raise SystemExit(f"{tool} has more pages than expected; nothing written.")


def moves_from(rows, names):
    out = []
    for r in reversed(rows):   # the wire is newest first
        for kind, club, name, other in read(r):
            n, i = names.find(name, club)
            m = [r["date"], club, kind, n, i, other]
            if m[:4] not in [x[:4] for x in out]:   # a trade is posted once by each club
                out.append(m)
    return sorted(out, key=lambda m: m[0])


def main():
    if not os.environ.get("PUCKAPI_KEY", "").strip():
        print("No PUCKAPI_KEY: goalie moves left as they are.")
        return
    today = datetime.now(ZoneInfo("America/New_York")).date()
    was = js(OUT.name)
    old = [m for m in was.get("moves", []) if len(m) == 6]
    since = str(max(today - timedelta(days=10), datetime.fromisoformat(START).date())) if old else START
    names = Names(js("nhl-teams-data.js"), js("goalie-moves-data.js"), table("wire-names.csv"))
    fixes = [[r["date"], r["club"], r["kind"], *names.find(r["name"], r["club"]), r["other"]] for r in table("wire-fixes.csv")]
    new = moves_from(call("get_transactions", "transactions", **{"from": since, "to": str(today), "limit": 200}), names)
    keep = [m for m in old if m[0] < since and m not in fixes]
    if len(new) < len([m for m in old if m[0] >= since]) - 3:
        raise SystemExit("The wire lost several moves it had before; nothing written.")
    fixes = [m for m in fixes if m[:4] not in [x[:4] for x in new]]   # the wire caught up
    write([*keep, *new, *fixes], str(today), ahl_lines(names, was.get("ahl")))


def table(name):
    with open(HERE / "data/moves" / name, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def ahl_lines(names, old):
    """This season's AHL record and save % by goalie, both clubs together after a trade (the NHL feed keeps only the first club's games)."""
    if old and datetime.now(ZoneInfo("America/New_York")).weekday() not in (0, 3):   # Mondays and Thursdays, to save credits
        return old
    out = {}
    for g in call("get_goalie_stats", "goalies", league="ahl", min_games=1, limit=50, sort_by="wins"):
        n, i = names.find(g["playerName"], "")
        out[str(i or n)] = [f"{g['wins']}-{g['losses']}-{g['otLosses']}", "" if g["savePct"] is None else f"{g['savePct']:.3f}".removeprefix("0")]
    return out


def played(moves):
    """The wire misses some moves. A goalie who plays in the other league has moved: NHL games from the shot data, AHL games from the daily log."""
    gm, by = js("goal-map-data.js"), {}
    at = {g[0]: i for i, g in enumerate(gm.get("goalies", []))}
    with open(HERE / "data/moves/events.csv", encoding="utf-8") as f:
        log = [(e["seen"], int(e["player_id"] or 0), e["team"]) for e in csv.DictReader(f) if e["league"] == "AHL"]
    for m in moves:
        if m[4]:
            by.setdefault(m[4], []).append(m)
    out = []
    for i, ms in by.items():
        games = [(gm["dates"][d[0]], 1, "up", "") for d in (gm["daily"][at[i]] if i in at else [])] + [(d, 1, "down", team) for d, k, team in log if k == i]
        up, club = None, ""
        for day, _, kind, what in sorted([(m[0], 0, m[2], m) for m in ms] + games, key=lambda x: x[:2]):
            if isinstance(what, list):
                club, up = what[1], {"up": True, "claim": True, "down": False, "sign": False}.get(kind, up)
            elif up is not None and up != (kind == "up"):   # a game on the day of a move counts after it
                out.append([day, club, kind, ms[-1][3], i, what, 1])
                up = kind == "up"
    return out


def write(moves, as_of, ahl):
    OUT.write_text("/* Goalie signings, recalls, assignments, trades and waiver claims, NHL transaction wire via PuckAPI, by build_goalie_wire.py.\n"
                   "   [date, club, kind, goalie, NHL id or 0, the other team, 1 if only a game shows it], oldest first */\n"
                   "window.GOALIE_WIRE = " + json.dumps({"asOf": as_of, "ahl": ahl, "moves": sorted(moves + played(moves), key=lambda m: m[0])}, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[") + ";\n", encoding="utf-8")
    print(f"goalie-wire-data.js: {len(moves)} moves")


def test():
    row = lambda text, team="AAA", **k: {"date": "2026-01-01", "team": team, "description": text, **k}
    for text, want, k in [
        ("Assigned G Al Ames to Troy (AHL). Reinstated G Bo Bell from injured reserve.", [("down", "AAA", "Al Ames", "Troy")], {}),
        ("Loaned D Cy Cole and G Al Ames to Troy (AHL).", [("down", "AAA", "Al Ames", "Troy")], {}),
        ("Loaned G Al Ames and Fs Cy Cole and Di Dunn to Troy (AHL).", [("down", "AAA", "Al Ames", "Troy")], {}),
        ("Assigned Gs Al Ames and Bo Bell to Port Hope (AHL).", [("down", "AAA", "Al Ames", "Port Hope"), ("down", "AAA", "Bo Bell", "Port Hope")], {}),
        ("Reassigned G Al Ames to Troy (asterisk)AHL).", [("down", "AAA", "Al Ames", "Troy")], {}),
        ("Assigned G Al Ames to Troy (AHL). Recalled G Bo Bell from Troy on an emergency basis. Signed F Cy Cole to a contract.", [("down", "AAA", "Al Ames", "Troy"), ("up", "AAA", "Bo Bell", "Troy")], {}),
        ("Recalled G Al Ames from Troy (AHL) on an emergency basis. Assigned Ames to Troy. Reinstated G Bo Bell from injured reserve.", [("up", "AAA", "Al Ames", "Troy"), ("down", "AAA", "Al Ames", "Troy")], {}),
        ("Acquired a 2027 seventh-round draft pick from Bay City for G Al Ames.", [("trade", "BBB", "Al Ames", "AAA")], {"with_team": "BBB"}),
        ("Acquired G Bo Bell from Detroit in exchange for Fs Cy Cole and Di Dunn, G Al Ames, a 2029 second-round pick.", [("trade", "AAA", "Bo Bell", "DET"), ("trade", "DET", "Al Ames", "AAA")], {}),
        ("Traded G Al Ames to Bay City for C Cy Cole.", [("trade", "BBB", "Al Ames", "AAA")], {"with_team": "BBB"}),
        ("Loaned F Cy Cole to Troy (AHL). Acquired F Di Dunn, 2027 third-round pick in a trade with Detroit in exchange for: C Ed East, G Al Ames, 2027 first-round pick.", [("trade", "DET", "Al Ames", "AAA")], {}),
        ("Claimed G Al Ames off waivers from Bay City. Waived D Cy Cole.", [("claim", "AAA", "Al Ames", "Bay City")], {}),
        ("Signed G Al Ames to a one-year contract. Placed G Al Ames and D Cy Cole on waivers.", [("sign", "AAA", "Al Ames", "")], {}),
        ("Agreed to terms with G Al Ames on a one-year contract. Signed G Bo Bell to a minor league contract with Troy (AHL).", [("sign", "AAA", "Al Ames", "")], {}),
        ("Signed G Al Ames to a two-year contract extension.", [], {}),
        ("Placed G Al Ames on injured reserve. Recalled F Cy Cole from Troy (AHL).", [], {}),
    ]:
        got = read(row(text, **k))
        assert got == want, f"{text}\n  got  {got}\n  want {want}"
    n = Names({"depth": {"AAA": [{"name": "Samuel Ames", "id": 5}, {"name": "Mads Sogaard", "id": 6}, {"name": "Dan Vladar", "id": 7}]}}, {}, [{"wire": "Marcus Jay", "club": "AAA", "name": "Jonas Jay"}])
    assert [n.find(x, "AAA") for x in ("Sam Ames", "Mads Søgaard", "Dan Vlader", "Mads Sogaard Nielsenon", "Marcus Jay", "No One")] == [("Samuel Ames", 5), ("Mads Sogaard", 6), ("Dan Vladar", 7), ("Mads Sogaard", 6), ("Jonas Jay", 0), ("No One", 0)]
    two = moves_from([row("Acquired G Al Ames from Bay City for a pick.", with_team="BBB"), row("Acquired a pick from Ada for G Al Ames.", "BBB", with_team="AAA")], n)
    assert two == [["2026-01-01", "AAA", "trade", "Al Ames", 0, "BBB"]], two
    print("all good")


if __name__ == "__main__":
    test() if "--test" in sys.argv else main()
