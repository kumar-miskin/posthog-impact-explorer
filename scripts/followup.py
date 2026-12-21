"""Enrich resolved peer discussions with author replies and commit chronology."""

import concurrent.futures, json, pathlib, subprocess, sys, time

P = pathlib.Path
root, out = map(P, sys.argv[1:3])
out.mkdir(exist_ok=True, parents=True)


def viable(t):
    return t["isResolved"] and any(
        (x["author"] or {}).get("__typename") == "User" and len(x["bodyText"]) >= 65
        for x in t["comments"]["nodes"]
    )


def batch(ids):
    results = {n: dict(threads=[]) for n in ids}
    cursors = {n: "null" for n in ids}
    while cursors:
        fields = " ".join(
            "p%s:pullRequest(number:%s){commits(last:25){nodes{commit{oid committedDate}}} reviewThreads(first:35,after:%s){pageInfo{hasNextPage endCursor} nodes{path isOutdated comments(first:6){nodes{url createdAt author{login} bodyText originalCommit{oid}}}}}}"
            % (n, n, c)
            for n, c in cursors.items()
        )
        q = '{repository(owner:"PostHog",name:"posthog"){' + fields + "}}"
        for i in range(5):
            try:
                data = json.loads(
                    subprocess.check_output(
                        ["gh", "api", "graphql", "-f", "query=" + q], timeout=55
                    )
                )["data"]["repository"]
                break
            except Exception:
                time.sleep(3 * (i + 1))
        else:
            raise RuntimeError(ids)
        cursors = {}
        for k, p in data.items():
            n = k[1:]
            page = p["reviewThreads"]
            results[n]["commits"] = [x["commit"] for x in p["commits"]["nodes"]]
            results[n]["threads"].extend(
                t
                for t in page["nodes"]
                if t["comments"]["nodes"]
                and (t["comments"]["nodes"][0]["author"] or {}).get("login") in keep[n]
            )
            if page["pageInfo"]["hasNextPage"]:
                cursors[n] = json.dumps(page["pageInfo"]["endCursor"])
    for n, r in results.items():
        (out / (n + ".json")).write_text(json.dumps(r))
    print(ids[0], len(ids), flush=True)


keep = {}
for f in root.glob("*.json"):
    for k, ts in json.loads(f.read_text()).items():
        authors = {
            t["comments"]["nodes"][0]["author"]["login"] for t in ts if viable(t)
        }
        if authors:
            keep[k] = authors
ids = sorted([k for k in keep if not (out / (k + ".json")).exists()], reverse=True)
print("pending", len(ids), flush=True)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    list(pool.map(batch, [ids[i : i + 10] for i in range(0, len(ids), 10)]))
