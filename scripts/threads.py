import pathlib, json, time, subprocess, sys, concurrent.futures

root = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
out.mkdir(exist_ok=True, parents=True)


def candidate(r):
    return r["reviews"]["totalCount"] > 20 or any(
        x["author"]
        and x["author"]["__typename"] == "User"
        and x["author"] != r["author"]
        and x["comments"]["totalCount"]
        for x in r["reviews"]["nodes"]
    )


def fetch(ids):
    results = {n: [] for n in ids}
    cursors = {n: "null" for n in ids}
    while cursors:
        fields = " ".join(
            "p%d:pullRequest(number:%d){reviewThreads(first:25,after:%s){pageInfo{hasNextPage endCursor} nodes{isResolved comments(first:1){nodes{author{login __typename} createdAt bodyText url}}}}}"
            % (n, n, c)
            for n, c in cursors.items()
        )
        q = '{repository(owner:"PostHog",name:"posthog"){' + fields + "}}"
        for i in range(6):
            try:
                data = json.loads(
                    subprocess.check_output(
                        ["gh", "api", "graphql", "-f", "query=" + q], timeout=50
                    )
                )["data"]["repository"]
                break
            except Exception:
                time.sleep((i + 1) * 4)
        else:
            raise RuntimeError(ids)
        cursors = {}
        for k, p in data.items():
            n = int(k[1:])
            page = p["reviewThreads"]
            results[n].extend(page["nodes"])
            if page["pageInfo"]["hasNextPage"]:
                cursors[n] = json.dumps(page["pageInfo"]["endCursor"])
    return results


def process(f):
    ids = [r["number"] for r in json.loads(f.read_text()) if candidate(r)]
    results = {}
    for i in range(0, len(ids), 20):
        results.update(fetch(ids[i : i + 20]))
    (out / f.name).write_text(json.dumps(results))
    print(f.name, len(ids), flush=True)


with concurrent.futures.ThreadPoolExecutor(3) as pool:
    while len(list(out.glob("*.json"))) < 46:
        missing = [
            f for f in sorted(root.glob("*.json")) if not (out / f.name).exists()
        ]
        if missing:
            list(pool.map(process, missing))
        else:
            time.sleep(5)
