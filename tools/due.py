"""Is a daily job due? GitHub starts scheduled jobs six to eleven hours late here (seen December 2026), so each one is asked for every hour and this says go once.

  python3 tools/due.py 08:00 --commit "Update goalie stats for"     due if no such commit since 08:00 UTC today (needs GH_TOKEN and GITHUB_REPOSITORY)
  python3 tools/due.py 16:00 21:00 --file starters-data.js          due if the file's asOf is older than the last of these times that has passed
  python3 tools/due.py --test

Prints due=true or due=false for $GITHUB_OUTPUT. Before the first time of the day nothing is due.
"""
import json, os, re, sys, urllib.request
from datetime import datetime, timezone


def last(times, now):
    """The latest of today's times (UTC) that has passed, or None."""
    t = [now.replace(hour=int(x[:2]), minute=int(x[3:]), second=0, microsecond=0) for x in times]
    return max((x for x in t if x <= now), default=None)


def due(times, done, now):
    """done: when the job last did its work, or None."""
    t = last(times, now)
    return bool(t and (done is None or done < t))


def committed(words, since):
    url = f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/commits?per_page=100&since={since:%Y-%m-%dT%H:%M:%SZ}"
    with urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": f"Bearer {os.environ['GH_TOKEN']}", "User-Agent": "goalie-stats-bot"}), timeout=30) as r:
        mine = [c["commit"]["committer"]["date"] for c in json.load(r) if c["commit"]["message"].startswith(words)]
    return datetime.fromisoformat(max(mine).replace("Z", "+00:00")) if mine else None


def read(path):
    m = re.search(r'"asOf":"(\d{4}-\d\d-\d\dT\d\d:\d\d)Z"', open(path, encoding="utf-8").read())
    return datetime.fromisoformat(m[1] + "+00:00") if m else None


def test():
    at = lambda s: datetime.fromisoformat(f"2027-01-0{s}:00+00:00")
    assert not due(["08:00"], None, at("2T07:59")), "too early"
    assert due(["08:00"], at("1T17:05"), at("2T08:10")) and due(["08:00"], None, at("2T23:10"))
    assert not due(["08:00"], at("2T08:14"), at("2T09:10")), "once a day"
    two = ["16:00", "21:00"]
    assert not due(two, at("1T21:05"), at("2T15:10")) and due(two, at("1T21:05"), at("2T16:10")) and not due(two, at("2T16:11"), at("2T20:10")) and due(two, at("2T16:11"), at("2T21:10")) and not due(two, at("2T21:11"), at("2T23:10"))
    print("due.py passes")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["--test"]:
        sys.exit(test())
    i = next(n for n, x in enumerate(a) if x.startswith("--"))
    times, now = a[:i], datetime.now(timezone.utc)
    t = last(times, now)
    yes = bool(t) and due(times, committed(a[i + 1], t) if a[i] == "--commit" else read(a[i + 1]), now)
    print(f"due={'true' if yes else 'false'}")
