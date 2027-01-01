"""Build the stand-alone GoalieZone site (goaliezone.tv) into dist-goaliezone/.

Cloudflare Pages runs this on every push to main (build command:
`python3 tools/build_goaliezone.py`, output directory: `dist-goaliezone`), so the
daily stats commits refresh goaliezone.tv on their own. Only the files the
GoalieZone page needs are copied; nothing else from the GRP site is published there.
"""
import hashlib, pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "dist-goaliezone"
SITE = "https://goaliezone.tv/"
# Flip to True once https://www.goalieresearch.com is live (Goldy, 2026-12-31): until then the
# GRP icon top right opens a "Coming soon" picture instead of the site, and the other GRP links use the github.io address.
GRP_LIVE = False
MAIN = "https://www.goalieresearch.com/" if GRP_LIVE else "https://goaltending-journal.github.io/goaltendingjournal/"

page = (ROOT / "nhl/index.html").read_text()
# every local file the page loads ("../x" from nhl/), plus what the scripts fetch at run time
needed = set(re.findall(r'(?:src|href)="\.\./([^"#?]+\.(?:js|css|png|ico|svg|json))"', page))
needed |= {"team-colours.json", "data/depth/goalie-numbers.json", "data/impact/xg-trees.json", "data/depth/minor-colours.json", "data/minors/numbers.json", "goalie-careers-data.js", "scoring-maps.js"}

# Depth Charts, the Season Oracle, Super Grids and Scoring Maps: goalies.html, shown inside the page by zone-tools.js, with its own files and what its scripts fetch
tools = (ROOT / "goalies.html").read_text()
needed |= {f for f in re.findall(r'(?:src|href)="([^"#?:]+\.(?:js|css))"', tools)}

shutil.rmtree(OUT, ignore_errors=True)
for rel in sorted(needed):
    src = ROOT / rel
    if src.exists():
        (OUT / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, OUT / rel)
shutil.copytree(ROOT / "nhl/img", OUT / "nhl/img")
for d in ("flags", "vendor/three"):
    shutil.copytree(ROOT / d, OUT / d)
for f in (ROOT / "fonts").glob("*"):
    if re.search(r"goaliezone|rajdhani|geist", f.name):
        (OUT / "fonts").mkdir(exist_ok=True); shutil.copy2(f, OUT / "fonts" / f.name)

# the page moves from /nhl/ to the root of goaliezone.tv
page = page.replace('src="img/', 'src="nhl/img/').replace('href="img/', 'href="nhl/img/').replace('srcset="img/', 'srcset="nhl/img/')
# links to GRP pages go to the main site; local assets lose their "../"
page = re.sub(r'href="\.\./([^"]+\.html[^"]*)"', lambda m: f'href="{MAIN}{m.group(1)}"', page)
page = page.replace('"../', '"')
if not GRP_LIVE:
    # the GRP icon is a button that opens the "Coming soon" picture (#znPromo, zone.js); the alerts sign-up (znSign) keeps working
    page, n = re.subn(r'<a id="znGRP" href="[^"]*"([^>]*)>(.*?)</a>', r'<button type="button" id="znGRP" aria-haspopup="dialog"\1>\2</button>', page, flags=re.S)
    assert n == 1, "the GRP icon was not found in nhl/index.html"
page = re.sub(r'<link rel="canonical"[^>]*>\n?', '', page)
page = re.sub(r'(<meta name="description"[^>]*>\n)', rf'\g<1><link rel="canonical" href="{SITE}">\n', page, count=1)
page = re.sub(r'(<meta property="og:url" content=")[^"]*', rf'\g<1>{SITE}', page)
# search and link-preview tags for goaliezone.tv (the GRP site's SEO lives in apply_seo_tags.py)
# goaliezone.tv's own title and description (Goldy, 2027-01-01: "B is perfect, don't want it to lead with NHL")
title = "GoalieZone.tv · Live NHL Goalie Tracker"
desc = "A live NHL goalie tracker with interactive shot maps, advanced stats, team depth charts, daily goalie movement and more."
page = re.sub(r"<title>[^<]*</title>", f"<title>{title}</title>", page, count=1)
page = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{desc}">', page, count=1)
IMG = SITE + "nhl/img/share-card.jpg"
tags = f"""<meta property="og:type" content="website">
<meta property="og:site_name" content="GoalieZone.tv">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{IMG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="GoalieZone logo over a hockey rink">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{IMG}">
<script type="application/ld+json">{{"@context":"https://schema.org","@type":"WebApplication","name":"GoalieZone.tv","alternateName":"NHL Goalie Zone","url":"{SITE}","description":"{desc}","applicationCategory":"SportsApplication","operatingSystem":"Any","isAccessibleForFree":true,"image":"{IMG}","publisher":{{"@type":"Organization","name":"The Goaltending Research Project","url":"https://www.goalieresearch.com/"}}}}</script>
"""
if 'property="og:' not in page:
    page = page.replace('<link rel="canonical"', tags + '<link rel="canonical"', 1)
(OUT / "index.html").write_text(page)

# the GRP menu, header, footer and every other toolkit's links stay on the GRP site; opened on its own, this page goes to the GoalieZone
tools = re.sub(r'<header class="topbar">.*?</header>|<header class="lid.*?</header>|<footer class="site-foot">.*?</footer>', "", tools, flags=re.S)
for sid in ("stSec", "gzSec", "dvSec", "bdcSec", "subSec"):   # a section and everything nested in it
    start = tools.index(f'<section id="{sid}"'); depth = 0
    for m in re.finditer(r"<(/?)section\b", tools[start:]):
        depth += -1 if m.group(1) else 1
        if not depth:
            tools = tools[:start] + tools[start + m.end() + 1:]; break
tools = re.sub(r'\shref="(?:\.\./)?[\w./-]*(?:\.html|nhl/)[^"]*"', "", tools)
tools = re.sub(r'<link rel="(?:canonical|icon|apple-touch-icon)"[^>]*>\n?|<meta property="og:[^>]*>\n?', "", tools)
tools = re.sub(r'<link [^>]*fonts\.g(?:oogleapis|static)\.com[^>]*>\n?', "", tools)   # GoalieZone has its own two fonts (zone-tools.css)
tools = re.sub(r'<img [^>]*src="photos/[^>]*>', "", tools)
tools = tools.replace("<head>", '<head>\n<meta name="robots" content="noindex">\n<script>if(parent===window)location.replace("./#depth-charts")</script>', 1)
(OUT / "goalies.html").write_text(tools)

# Browsers keep .js, .css and .json files for hours (Cloudflare sends max-age=14400) but always ask for the page again, so after an update
# a returning visitor got the new page with old files and saw it broken (2026-12-31). Every link to a file now carries this build's stamp:
# anything new has a new address, and a page and its files always come from the same build
files = [p for p in sorted(OUT.rglob("*")) if p.suffix in (".js", ".css", ".json", ".html")]
stamp = hashlib.sha256(b"".join(p.read_bytes() for p in files)).hexdigest()[:10]
known = {p.relative_to(OUT).as_posix() for p in files if p.suffix != ".html"}
def fresh(m):
    return f"{m.group(1)}{m.group(2)}?v={stamp}{m.group(3)}" if m.group(2).removeprefix("./") in known else m.group(0)
for p in files:
    if p.suffix in (".js", ".html") and "vendor" not in p.parts:   # src, href, import() and fetch all name a file in quotes
        p.write_text(re.sub(r"""(["'])((?:\./)?[\w./-]+\.(?:js|css|json))(["'])""", fresh, p.read_text()))

(OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n")
(OUT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>{SITE}</loc></url>\n</urlset>\n')
print("built", sum(1 for _ in OUT.rglob("*") if _.is_file()), "files into", OUT.name)
