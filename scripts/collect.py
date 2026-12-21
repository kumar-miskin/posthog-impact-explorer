import datetime as dt, json, subprocess, time, concurrent.futures, pathlib, sys

out = pathlib.Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
end = dt.datetime.fromisoformat(sys.argv[2].rstrip("Z"))
query = """query($q:String!,$c:String){search(type:ISSUE,query:$q,first:75,after:$c){
issueCount pageInfo{hasNextPage endCursor} nodes{... on PullRequest{
number title bodyText mergedAt author{login __typename} labels(first:15){nodes{name}}
closingIssuesReferences(first:4){nodes{title number url}}
reviews(first:20){totalCount nodes{author{login __typename} state submittedAt comments{totalCount}}}
}}}}"""


def get(q, c):
    for i in range(7):
        try:
            cmd = ["gh", "api", "graphql", "-f", "query=" + query, "-f", "q=" + q]
            if c:
                cmd += ["-f", "c=" + c]
            return json.loads(subprocess.check_output(cmd, timeout=55))["data"][
                "search"
            ]
        except Exception as e:
            print(q, str(e)[:65], flush=True)
            time.sleep(3 * (i + 1))
    raise RuntimeError(q)


def batch(pair):
    a, b = pair
    f = out / (str(a) + ".json")
    if f.exists():
        return
    q = (
        "repo:PostHog/posthog is:pr merged:"
        + str(a)
        + ".."
        + str(b)
        + " sort:created-asc"
    )
    for attempt in range(3):
        rows = {}
        cursor = None
        while True:
            data = get(q, cursor)
            if data["issueCount"] >= 1000:
                raise ValueError(q)
            for r in data["nodes"]:
                rows[r["number"]] = r
            if not data["pageInfo"]["hasNextPage"]:
                break
            cursor = data["pageInfo"]["endCursor"]
        if len(rows) == data["issueCount"]:
            f.write_text(json.dumps(list(rows.values())))
            print(a, len(rows), flush=True)
            return
    raise ValueError((q, len(rows), data["issueCount"]))


days = [end.date() - dt.timedelta(days=i) for i in range(90, -1, -1)]
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(
        pool.map(
            batch, [(d, days[min(i + 1, 90)]) for i, d in enumerate(days) if i % 2 == 0]
        )
    )
