"""Daily log of which team each goalie plays for (Goldy, 2026-12-22): NHL, AHL, ECHL and Europe.

Reads each goalie's season totals from the NHL feed (api-web.nhle.com) and compares them with yesterday's.
When games played goes up at a team, the goalie appeared there between the two pulls, and that is logged.

It records appearances, not call-ups: a goalie who is recalled but only backs up does not show. The feed doesn't
say in which order a season's teams came, so nothing is dated before the first pull (the baseline).

Who is followed: every goalie on an NHL club's roster or prospect list, the ids in data/depth/*-sheet.csv and
nhl-teams-data.js, and data/moves/goalies.csv (minor-league and UFA goalies the club lists leave out).

Writes  data/moves/state.json     last totals per goalie (what the next run compares with)
        data/moves/events.csv     one row per goalie, team and pull: since < appearance <= seen
        goalie-moves-data.js      window.GOALIE_MOVES for the Depth Charts view

    python build_goalie_moves.py
"""
import csv, json, re, sys, time, unicodedata, urllib.error, urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

API = "https://api-web.nhle.com/v1"
HERE = Path(__file__).resolve().parent
FIELDS = ["since", "seen", "player_id", "name", "league", "team", "games_added", "season_gp", "moved_from"]
CLUBS = ("ANA BOS BUF CAR CBJ CGY CHI COL DAL DET EDM FLA LAK MIN MTL NJD NSH NYI NYR OTT PHI PIT SEA SJS STL TBL TOR "
         "UTA VAN VGK WPG WSH").split()
TOURNAMENT = re.compile(r"^(OG|WC|WCup|WJC?|WJC-\w+|WHC\S*|U-?\d\d\S*|4 ?Nations.*|Olympics?)$", re.I)   # national teams, not a move

NORTH_AMERICA = re.compile(r"^(NCAA|H-EAST|ECAC|BIG ?10|B1G|CCHA|NCHC|HE|AHA|HIGH-.*|USHS.*|U ?SPORTS|CIS|OHL|WHL|QMJHL|CHL|USHL|NTDP.*|USNTDP|"
                           r"NAHL|NA3HL|BCHL|AJHL|SJHL|MJHL|CCHL|OJHL|NOJHL|MHL-CAN|MJAHL|LHJAAAQ|GTHL|EHL|NCDC)$", re.I)


def group(league):
    """Goldy's groups (2026-12-22): Europe holds every league there, juniors too; College / Juniors is North America only."""
    return league if league in ("NHL", "AHL", "ECHL") else "College / Juniors" if NORTH_AMERICA.match(league) else "Europe"


def get(url):
    """JSON from the feed, or None if it isn't there; a small pause so the feed is read gently."""
    req = urllib.request.Request(url, headers={"User-Agent": "goaltendingjournal-stats-bot"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.load(r)
            time.sleep(0.25)
            return data
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            err = e
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            err = e
        time.sleep(3 * (attempt + 1))
    print(f"Skipped {url}: {err}", file=sys.stderr)
    return None


def clean(s):
    """The feed double-encodes some European names (KÃ¤rpÃ¤t for Kärpät)."""
    if "Ã" in s or "Å" in s:
        for enc in ("latin-1", "cp1252"):
            try:
                return s.encode(enc).decode("utf-8")
            except UnicodeError:
                pass
    return s


def text(v):
    return clean(v.get("default", "") if isinstance(v, dict) else v or "")


def last_name(s):
    plain = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", "", plain).split(" ")[-1]


def season_of(day):
    start = day.year if day.month >= 9 else day.year - 1
    return f"{start}{start + 1}"


def totals(land, season):
    """{"AHL|Hershey Bears": games} for this regular season, clubs only."""
    out = {}
    for r in land.get("seasonTotals") or []:
        league, team = text(r.get("leagueAbbrev")), text(r.get("teamName"))
        if str(r.get("season")) != season or r.get("gameTypeId") != 2 or not team or TOURNAMENT.match(league):
            continue
        key = f"{league}|{team}"
        out[key] = out.get(key, 0) + int(r.get("gamesPlayed") or 0)
    return out


def compare(old, new, last):
    """Appearances since the last pull: [(key, games added, season games, team moved from)], and the latest team.

    More than one team can rise between two pulls. Their order is unknown, so then no move is claimed and the
    latest team is left open until the next single-team appearance."""
    up = [(k, gp - old.get(k, 0), gp) for k, gp in new.items() if gp > old.get(k, 0)]
    if len(up) != 1:
        return [(k, n, gp, "") for k, n, gp in up], ("" if up else last)
    k, n, gp = up[0]
    return [(k, n, gp, last if last and last != k else "")], k


def followed():
    """{id: {"name", "club"}} for every goalie to follow."""
    out = {}
    def add(pid, name, club, by_hand=False):
        if str(pid or "").isdigit():
            out.setdefault(str(pid), {"name": name, "club": club, "check": by_hand})
    for path in [HERE / "data/moves/goalies.csv", *sorted((HERE / "data/depth").glob("*-sheet.csv"))]:
        if path.exists():
            with open(path, encoding="utf-8") as f:
                for r in csv.DictReader(f):
                    add(r["player_id"], r["name"], r["club"], by_hand=path.name == "goalies.csv")
    js = HERE / "nhl-teams-data.js"
    if js.exists():
        t = js.read_text(encoding="utf-8")
        for club, rows in json.loads(t[t.index("{", t.index("window.NHL_TEAMS")):t.rindex("}") + 1])["depth"].items():
            for r in rows:
                add(r["id"], r["name"], club)
    for club in CLUBS:
        for url in (f"{API}/roster/{club}/current", f"{API}/prospects/{club}"):
            for p in (get(url) or {}).get("goalies", []):
                add(p["id"], f'{text(p.get("firstName"))} {text(p.get("lastName"))}'.strip(), club)
    return out


def update(state, goalies, fetch, today, season):
    """Compare every goalie with the saved state; returns the new events. Changes state in place."""
    events, saved = [], state.setdefault("goalies", {})
    for pid, g in goalies.items():
        land = fetch(pid)
        if not land:
            continue                                    # keep yesterday's totals and try again tomorrow
        name = f'{text(land.get("firstName"))} {text(land.get("lastName"))}'.strip()
        if g.get("check") and (land.get("position") != "G" or last_name(name) != last_name(g["name"])):
            print(f'Skipped id {pid}: expected {g["name"]}, feed has {name}', file=sys.stderr)
            continue
        new, old = totals(land, season), saved.get(pid)
        bio = {"born": land.get("birthDate") or "", "nat": land.get("birthCountry") or ""}
        if old is None:                                 # first sight is the baseline: no events
            last = next(iter(new)) if len(new) == 1 else ""
        else:
            before = old["totals"] if old["season"] == season else {}
            rows, last = compare(before, new, old["last"])
            for key, n, gp, came in rows:
                league, team = key.split("|", 1)
                events.append(dict(zip(FIELDS, [old["pulled"], today, pid, name, league, team, n, gp, came.replace("|", ": ")])))
        saved[pid] = {"name": name, "club": g["club"], "now": text(land.get("currentTeamAbbrev")), "season": season, "totals": new, "last": last, "pulled": today, **bio}
    return events


def site_data(state, events, today, season):
    rows = {}
    for e in events:
        rows.setdefault(e["player_id"], []).append(e)
    goalies = {}
    for pid, g in state["goalies"].items():
        if g["season"] != season or not g["totals"]:
            continue
        league, _, team = g["last"].partition("|")
        goalies[pid] = {"name": g["name"], "club": g["club"], "now": g.get("now", ""), "last": {"league": league, "team": team} if team else None,
                        "stops": [dict(zip(("league", "team"), k.split("|", 1)), gp=n) for k, n in g["totals"].items()],
                        "events": [{"since": e["since"], "seen": e["seen"], "league": e["league"], "team": e["team"],
                                    "added": int(e["games_added"]), "gp": int(e["season_gp"]), "from": e["moved_from"]} for e in rows.get(pid, [])]}
    # Every goalie followed, also without games this season; nat is the country of birth
    bio = {pid: {"born": g["born"], "nat": g["nat"]} for pid, g in state["goalies"].items() if g.get("born") or g.get("nat")}
    groups = {s["league"]: group(s["league"]) for g in goalies.values() for s in g["stops"]}
    return {"asOf": today, "season": season, "logStarted": state["started"], "groups": groups, "bio": bio, "goalies": goalies}


def main():
    day = datetime.now(ZoneInfo("America/New_York")).date()
    today, season = day.isoformat(), season_of(day)
    folder = HERE / "data" / "moves"
    folder.mkdir(parents=True, exist_ok=True)
    state_path, log_path = folder / "state.json", folder / "events.csv"
    state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {"started": today}
    goalies = followed()
    read = 0
    def fetch(pid):
        nonlocal read
        land = get(f"{API}/player/{pid}/landing")
        read += bool(land)
        return land
    new = update(state, goalies, fetch, today, season)
    if read < len(goalies) * 0.8:
        sys.exit(f"The feed answered for only {read} of {len(goalies)} goalies; leaving the log alone.")
    log = []
    if log_path.exists():
        with open(log_path, encoding="utf-8") as f:
            log = list(csv.DictReader(f))
    log += new
    with open(log_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(log)
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=0, sort_keys=True) + "\n", encoding="utf-8")
    season_start = f"{season[:4]}-09-01"
    data = site_data(state, [e for e in log if e["seen"] >= season_start], today, season)
    (HERE / "goalie-moves-data.js").write_text(
        "/* Where each goalie has played this season, NHL feed, via build_goalie_moves.py. Appearances, not call-ups:\n"
        "   an event means the goalie played there after `since` and by `seen`. `stops` has no date order.\n"
        "   `now` is the NHL club the feed lists him with today (after a trade, the new one); empty when it lists none.\n"
        "   `bio` has birth date and country of birth; `groups` puts each league in a Depth Charts group. */\n"
        "window.GOALIE_MOVES = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"{read} goalies read, {len(new)} new appearances, {sum(1 for e in new if e['moved_from'])} moves")


if __name__ == "__main__":
    main()
