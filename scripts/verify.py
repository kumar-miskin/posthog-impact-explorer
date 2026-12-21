"""Fetch public file evidence. Store patch content in local cache only."""

import pathlib, json, re, sys, subprocess, concurrent.futures, time

P = pathlib.Path
if __name__ == "__main__":
    root, follow, cache = map(P, sys.argv[1:4])
    cache.mkdir(exist_ok=True, parents=True)


def get(key):
    f = cache / (key + ".json")
    if f.exists():
        return
    url = "repos/PostHog/posthog/" + (
        "pulls/" + key + "/files?per_page=100"
        if len(key) < 10
        else "commits/" + key + "?per_page=100"
    )
    for i in range(4):
        try:
            d = json.loads(subprocess.check_output(["gh", "api", url], timeout=40))
            files = d if isinstance(d, list) else d["files"]
            f.write_text(
                json.dumps(
                    [
                        {k: x.get(k) for k in ["filename", "patch", "status"]}
                        for x in files
                    ]
                )
            )
            return
        except Exception:
            time.sleep(3 * (i + 1))
    print("missing", key, flush=True)


def cited(t, d, r):
    x, *others = t["comments"]["nodes"]
    if (
        not r["author"]
        or not x["author"]
        or x["author"]["login"] == r["author"]["login"]
    ):
        return
    for m in others:
        if (
            not m["author"]
            or m["author"]["login"] != r["author"]["login"]
            or not x["createdAt"] < m["createdAt"] <= r["mergedAt"]
        ):
            continue
        if re.search(
            r"\b(not changed|no change|didn't change|won't fix|leaving .* as is|not fixing|not addressed|unchanged)\b",
            m["bodyText"][:100],
            re.I,
        ):
            continue
        for sha in re.findall(r"\b[a-f0-9]{7,40}\b", m["bodyText"]):
            for c in d["commits"]:
                if (
                    c["oid"].startswith(sha)
                    and x["createdAt"] < c["committedDate"] <= r["mergedAt"]
                    and c["oid"] != (x.get("originalCommit") or {}).get("oid")
                ):
                    return c["oid"], m


if __name__ == "__main__":
    rs = {
        str(r["number"]): r
        for f in root.glob("*.json")
        for r in json.loads(f.read_text())
    }
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        if len(sys.argv) > 4:
            list(pool.map(get, sys.argv[4:]))
        else:
            keys = set()
            for f in follow.glob("*.json"):
                d = json.loads(f.read_text())
                for t in d["threads"]:
                    c = cited(t, d, rs[f.stem])
                    if c:
                        keys.add(c[0])
            list(pool.map(get, keys))
