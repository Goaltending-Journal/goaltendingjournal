"""Build oracle-3d-layout.js: a semantic layout for the 3D Master Oracle.

Each study in data.js is embedded from its title and abstract with an open text
model that runs locally. The studies are then placed on a unit sphere so that
similar studies sit near each other, and each study's nearest neighbours are
recorded from the full embeddings (not from the sphere positions).

Abstracts come from OpenAlex. They are cached outside the repo and never
written to the output file.

    pip install torch transformers requests numpy
    python tools/build_oracle_layout.py --collect-only   # fetch abstracts only
    python tools/build_oracle_layout.py                  # full build
"""

import argparse
import datetime
import difflib
import json
import os
import re
import tempfile
import time
from pathlib import Path

import numpy as np
import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "oracle-3d-layout.js"
CACHE = Path(tempfile.gettempdir()) / "oracle-layout-abstracts.json"

MODEL = "BAAI/bge-large-en-v1.5"
REVISION = "d4aa6901d3a41ba39fb536a557fa166f842b0e09"
NEIGHBOURS = 5
SEED = 7


def load_records():
    text = (ROOT / "data.js").read_text(encoding="utf-8")
    start = text.index("[", text.index("const REC"))
    records, _ = json.JSONDecoder().raw_decode(text[start:])
    ids = [r["i"] for r in records]
    if len(set(ids)) != len(ids):
        raise SystemExit("data.js has duplicate study ids")
    return records


def plain(title):
    title = re.sub(r"<[^>]+>", " ", title or "")
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def same_title(a, b):
    a, b = plain(a), plain(b)
    if not a or not b:
        return False
    return a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() > 0.7


def rebuild_abstract(index):
    words = sorted((pos, word) for word, places in index.items() for pos in places)
    return re.sub(r"\s+", " ", " ".join(word for _, word in words)).strip()


def fetch_work(session, key):
    """Return the OpenAlex work, or None if OpenAlex does not hold it."""
    url = f"https://api.openalex.org/works/{key}"
    params = {"select": "id,title,abstract_inverted_index"}
    for attempt in range(5):
        reply = session.get(url, params=params, timeout=30)
        if reply.status_code == 404:
            return None
        if reply.status_code == 429 or reply.status_code >= 500:
            time.sleep(2**attempt)
            continue
        reply.raise_for_status()
        return reply.json()
    raise SystemExit(f"OpenAlex kept refusing {key}; try again later")


def collect(records, refresh):
    cache = {}
    if CACHE.exists() and not refresh:
        cache = json.loads(CACHE.read_text(encoding="utf-8"))
    session = requests.Session()
    session.headers["User-Agent"] = "oracle-layout-builder/1.0"
    for rec in records:
        keys = [f"{kind}:{rec[kind]}" for kind in ("doi", "pmid") if rec.get(kind)]
        for key in keys:
            if key not in cache:
                work = fetch_work(session, key)
                cache[key] = {
                    "title": (work or {}).get("title"),
                    "abstract": rebuild_abstract((work or {}).get("abstract_inverted_index") or {}),
                }
                time.sleep(0.12)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")

    texts, with_abstract = [], []
    for rec in records:
        abstract = ""
        for kind in ("doi", "pmid"):
            hit = cache.get(f"{kind}:{rec.get(kind)}")
            if not hit or len(hit["abstract"].split()) < 25:
                continue
            if not same_title(rec["t"], hit["title"]):
                print(f"  title differs, abstract skipped: study {rec['i']}: {rec['t']!r} / {hit['title']!r}")
                continue
            abstract = hit["abstract"]
            break
        with_abstract.append(bool(abstract))
        texts.append(f"{rec['t']}. {abstract or rec['j']}")
    return texts, with_abstract


def embed(texts):
    # Threaded weight loading crashes PyTorch on some Python 3.15 setups.
    os.environ.setdefault("HF_DEACTIVATE_ASYNC_LOAD", "1")
    import torch
    from transformers import AutoModel, AutoTokenizer

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Embedding on {torch.cuda.get_device_name(0) if device == 'cuda' else 'CPU'}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
    model = AutoModel.from_pretrained(MODEL, revision=REVISION, use_safetensors=True).to(device).eval()
    parts = []
    with torch.inference_mode():
        for start in range(0, len(texts), 32):
            batch = tokenizer(texts[start : start + 32], padding=True, truncation=True,
                              max_length=512, return_tensors="pt").to(device)
            first = model(**batch).last_hidden_state[:, 0]
            parts.append(torch.nn.functional.normalize(first.float(), dim=1).cpu())
    return torch.cat(parts).numpy().astype(np.float64)


def affinities(dist, perplexity):
    """Symmetric t-SNE input probabilities from a squared distance matrix."""
    n = len(dist)
    probs = np.zeros((n, n))
    for row in range(n):
        others = np.arange(n) != row
        d = dist[row, others]
        d = d - d.min()
        low, high, beta = 0.0, np.inf, 1.0
        for _ in range(80):
            p = np.exp(-d * beta)
            p /= p.sum()
            entropy = -(p * np.log(np.maximum(p, 1e-300))).sum()
            if entropy > np.log(perplexity):
                low, beta = beta, beta * 2 if np.isinf(high) else (beta + high) / 2
            else:
                high, beta = beta, (low + beta) / 2
        probs[row, others] = p
    return (probs + probs.T) / (2 * n)


def sphere_layout(sim, perplexity=8.0, width=0.35, spread=0.15, min_gap=5.0, steps=2500, restarts=24):
    """t-SNE with the points held on a unit sphere; the best restart is kept."""
    import torch

    n = len(sim)
    p = torch.tensor(affinities(2 - 2 * sim, perplexity), dtype=torch.float64)
    off = ~torch.eye(n, dtype=torch.bool)
    generator = torch.Generator().manual_seed(SEED)
    raw = torch.randn(restarts, n, 3, generator=generator, dtype=torch.float64).requires_grad_(True)
    optimiser = torch.optim.Adam([raw], lr=0.05)
    schedule = torch.optim.lr_scheduler.CosineAnnealingLR(optimiser, steps)
    log_p = torch.log(p[off].clamp_min(1e-12))
    min_chord = 2 * np.sin(np.radians(min_gap) / 2)

    def losses():
        x = torch.nn.functional.normalize(raw, dim=2)
        gap = (2 - 2 * x @ x.transpose(1, 2)).clamp_min(0)[:, off]
        kernel = 1 / (1 + gap / width**2)
        q = kernel / kernel.sum(1, keepdim=True)
        kl = (p[off] * (log_p - torch.log(q))).sum(1)
        # Keeps the cloud centred, so the globe has no bare side.
        centre = spread * (x.mean(1) ** 2).sum(1) * n**0.5
        # Keeps near-identical studies far enough apart to click.
        crowding = ((min_chord - (gap + 1e-12).sqrt()).clamp_min(0) / min_chord).square().sum(1)
        return kl + centre + crowding, x

    for _ in range(steps):
        optimiser.zero_grad()
        losses()[0].sum().backward()
        optimiser.step()
        schedule.step()
    with torch.no_grad():
        loss, x = losses()
    best = int(loss.argmin())
    print(f"Layout loss {loss[best]:.3f} (worst restart {loss.max():.3f})")
    return x[best].numpy()


def nearest(sim, count):
    masked = sim.copy()
    np.fill_diagonal(masked, -np.inf)
    return np.argsort(-masked, axis=1, kind="stable")[:, :count]


def report(records, sim, dirs, near):
    on_sphere = nearest(dirs @ dirs.T, NEIGHBOURS)
    kept = np.mean([len(set(a) & set(b)) / NEIGHBOURS for a, b in zip(near, on_sphere)])
    angles = np.degrees(np.arccos(np.clip(dirs @ dirs.T, -1, 1)))
    np.fill_diagonal(angles, np.inf)
    print(f"Neighbours also nearest on the sphere: {kept:.0%} (chance {NEIGHBOURS / (len(dirs) - 1):.0%})")
    print(f"Closest pair {angles.min():.2f} degrees, median gap to nearest {np.median(angles.min(1)):.2f}")
    print(f"Offset of the cloud's centre: {np.linalg.norm(dirs.mean(0)):.3f}")
    topics = [set(r["tp"]) for r in records]
    shared = np.mean([bool(topics[a] & topics[b]) for a in range(len(near)) for b in near[a]])
    pairs = [bool(topics[a] & topics[b]) for a in range(len(near)) for b in range(len(near)) if a != b]
    print(f"Neighbours sharing a research topic: {shared:.0%} (any pair {np.mean(pairs):.0%})")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--collect-only", action="store_true", help="fetch abstracts and stop")
    parser.add_argument("--refresh", action="store_true", help="ignore cached abstracts")
    args = parser.parse_args()

    records = load_records()
    texts, with_abstract = collect(records, args.refresh)
    print(f"{len(records)} studies, {sum(with_abstract)} with abstracts")
    if args.collect_only:
        return

    vectors = embed(texts)
    sim = vectors @ vectors.T
    near = nearest(sim, NEIGHBOURS)
    dirs = sphere_layout(sim)
    report(records, sim, dirs, near)

    ids = [r["i"] for r in records]
    layout = {
        "made": datetime.date.today().isoformat(),
        "model": MODEL,
        "dirs": {str(i): [round(float(v), 4) + 0.0 for v in d] for i, d in zip(ids, dirs)},
        "near": {str(i): [ids[k] for k in row] for i, row in zip(ids, near)},
    }
    body = json.dumps(layout, separators=(",", ":"))
    OUT.write_text(
        "// Generated by tools/build_oracle_layout.py from data.js. Do not edit by hand.\n"
        f"window.GRP_ORACLE3D_LAYOUT = {body};\n",
        encoding="utf-8", newline="\n",
    )
    print(f"Wrote {OUT.name}")


if __name__ == "__main__":
    main()
