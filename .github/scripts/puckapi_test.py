"""Branch-only: this season's goalie moves as short facts (date, club, action, goalie, other club), printed as notices."""
import json, os, re, urllib.request

KEY = os.environ["PUCKAPI_KEY"].strip()
def note(t, m): print(f"::notice title={t}::" + str(m).replace("%", "%25").replace("\n", "%0A"))
def call(tool, **body):
    req = urllib.request.Request("https://mcp.puckapi.com/v1/" + tool, data=json.dumps(body).encode(), method="POST",
                                 headers={"x-api-key": KEY, "Content-Type": "application/json", "User-Agent": "grp-stats-test"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)["data"], r.headers.get("x-credits-remaining")

VERB = r"(?:Recalled|Assigned|Loaned|Reassigned|Returned|Signed|Re-signed|Acquired|Traded|Claimed|Placed|Waived|Activated|Released|Reinstated|Designated|Sent|Named|Suspended|Agreed|Announced|Promoted|Moved|Added)"
rows, off, left = [], 0, None
for _ in range(20):                      # 2 credits a page
    d, left = call("get_transactions", **{"from": "2026-09-25", "to": "2026-12-28", "limit": 100, "offset": off})
    rows += d["transactions"]
    if d.get("next_offset") is None: break
    off = d["next_offset"]
out, odd = [], []
for t in rows:
    for s in re.split(r"\.\s+(?=" + VERB + r"\b)", t["description"].rstrip(". ")):
        if not re.search(r"\bGs?\b", s): continue
        verb = s.split()[0]
        dest = re.findall(r"\b(?:to|from|with)\s+(?:the\s+)?([A-Z][\w.'’ -]+?)\s*\((AHL|ECHL)\)", s)
        flags = ("emergency" if "emergency" in s else "") + (" waivers" if "waiver" in s else "") + (" IR" if "injured" in s else "")
        names = []
        for m in re.finditer(r"\bGs?\s+((?:[A-Z][\w.'’-]+\s?){2,3}(?:(?:,|\s?and)\s+(?![A-Z]{1,2}\s)(?:[A-Z][\w.'’-]+\s?){2,3})*)", s):
            names += [n.strip() for n in re.split(r",|\band\b", m.group(1)) if n.strip()]
        if names:
            for n in names: out.append("|".join([t["date"][5:10], t["team"] or "", verb, n, dest[0][0] if dest else "", dest[0][1] if dest else "", flags.strip()]))
        else: odd.append(s[:120])
note("summary", json.dumps({"rows": len(rows), "goalie_moves": len(out), "unread": len(odd), "from": min(t["date"] for t in rows), "credits_left": left}))
for i in range(0, min(len(out), 900), 130): note(f"moves {i}", "\n".join(out[i:i + 130]))
if odd: note("unread", "\n".join(odd[:25]))
