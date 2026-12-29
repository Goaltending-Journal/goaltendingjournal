import collections, json, os, re, unicodedata, urllib.error, urllib.request

KEY = os.environ.get("PUCKAPI_KEY", "").strip()
def note(t, m): print(f"::notice title={t}::" + str(m).replace("%", "%25").replace("\n", "%0A"))
norm = lambda s: re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower())

def call(tool, **body):
    req = urllib.request.Request("https://mcp.puckapi.com/v1/" + tool, data=json.dumps(body).encode(), method="POST",
                                 headers={"x-api-key": KEY, "Content-Type": "application/json", "User-Agent": "grp-stats-test"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r).get("data"), r.headers.get("x-credits-remaining")
    except urllib.error.HTTPError as e:
        note(tool + " error", f"HTTP {e.code} " + e.read(300).decode("utf-8", "ignore").replace(KEY or "\0", "***"))
        return None, None

if not KEY:
    note("setup", "PUCKAPI_KEY is empty or missing"); raise SystemExit

src = open("nhl-teams-data.js", encoding="utf-8").read()
depth = json.JSONDecoder().raw_decode(src[src.index("{"):])[0]["depth"]
ours = {norm(g["name"]): (g["name"], g["level"], club) for club, gs in depth.items() for g in gs if g["level"] != "EBUG"}

for lg in ("ahl", "echl"):
    d, left = call("get_goalie_stats", league=lg, min_games=1, limit=50, sort_by="wins")
    if not d: continue
    gs = d.get("goalies") or []
    fill = collections.Counter(k for g in gs for k, v in g.items() if v is not None)
    note(lg + " goalies", json.dumps({"rows": len(gs), "top": {k: v for k, v in d.items() if k != "goalies"}, "filled": fill, "credits_left": left}, default=str)[:3000])
    hit = [ours[norm(g.get("playerName"))] for g in gs if norm(g.get("playerName")) in ours]
    note(lg + " match", f"{len(hit)} of {len(gs)} are on our depth charts")

d, left = call("get_transactions", **{"from": "2026-12-14", "to": "2026-12-28", "limit": 100})
if d:
    tx = d.get("transactions") or []
    hits = [t for t in tx if any(len(n) > 7 and n in norm(json.dumps(t, ensure_ascii=False)) for n in ours)]
    text = lambda t: next((v for k, v in t.items() if k in ("text", "description", "detail")), "")
    gk = [t for t in tx if re.search(r"\bgoal(ie|tender|tending|keeper)s?\b|, G\b|\bG [A-Z]", str(text(t)))]
    note("transactions", json.dumps({"rows": len(tx), "total": d.get("total"), "fields": sorted({k for t in tx for k in t}), "types": collections.Counter(t.get("type") for t in tx),
                                     "note": d.get("note"), "names_a_goalie_we_chart": len(hits), "marks_goalies_in_text": len(gk), "newest": max((str(t.get("date")) for t in tx), default=None), "credits_left": left}, default=str)[:3000])
    note("transactions, 3 examples", "\n".join(f"{t.get('date')} {t.get('type')}: {text(t)}" for t in (hits or tx)[:3]))
