"""Build the stand-alone GoalieZone site (goaliezone.tv) into dist-goaliezone/.

Cloudflare Pages runs this on every push to main (build command:
`python3 tools/build_goaliezone.py`, output directory: `dist-goaliezone`), so the
daily stats commits refresh goaliezone.tv on their own. Only the files the
GoalieZone page needs are copied; nothing else from the GRP site is published there.
"""
import pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "dist-goaliezone"
SITE = "https://goaliezone.tv/"
MAIN = "https://www.goalieresearch.com/"   # where links to the GRP go

page = (ROOT / "nhl/index.html").read_text()
# every local file the page loads ("../x" from nhl/), plus what the scripts fetch at run time
needed = set(re.findall(r'(?:src|href)="\.\./([^"#?]+\.(?:js|css|png|ico|svg|json))"', page))
needed |= {"team-colours.json", "data/depth/goalie-numbers.json", "data/impact/xg-trees.json"}

shutil.rmtree(OUT, ignore_errors=True)
for rel in sorted(needed):
    src = ROOT / rel
    if src.exists():
        (OUT / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, OUT / rel)
shutil.copytree(ROOT / "nhl/img", OUT / "nhl/img")
for f in (ROOT / "fonts").glob("*"):
    if re.search(r"goaliezone|rajdhani", f.name):
        (OUT / "fonts").mkdir(exist_ok=True); shutil.copy2(f, OUT / "fonts" / f.name)

# the page moves from /nhl/ to the root of goaliezone.tv
page = page.replace('src="img/', 'src="nhl/img/').replace('href="img/', 'href="nhl/img/')
# links to GRP pages go to the main site; local assets lose their "../"
page = re.sub(r'href="\.\./([^"]+\.html[^"]*)"', lambda m: f'href="{MAIN}{m.group(1)}"', page)
page = page.replace('"../', '"')
page = re.sub(r'<link rel="canonical"[^>]*>\n?', '', page)
page = re.sub(r'(<meta name="description"[^>]*>\n)', rf'\g<1><link rel="canonical" href="{SITE}">\n', page, count=1)
page = re.sub(r'(<meta property="og:url" content=")[^"]*', rf'\g<1>{SITE}', page)
(OUT / "index.html").write_text(page)
(OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n")
(OUT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>{SITE}</loc></url>\n</urlset>\n')
print("built", sum(1 for _ in OUT.rglob("*") if _.is_file()), "files into", OUT.name)
