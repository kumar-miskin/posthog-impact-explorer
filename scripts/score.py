"""Build a bounded portfolio of auditable evidence for each GitHub account."""

import collections as co, datetime as dt, json, pathlib, re, sys

P = pathlib.Path
root, threads, target = map(P, sys.argv[1:4])
end = dt.datetime.fromisoformat(sys.argv[4].rstrip("Z"))
start = end - dt.timedelta(days=90)


def load(path):
    return json.loads(path.read_text())


def clean(t):
    return " ".join(t.split())


def matches(pattern, s):
    return re.search(pattern, s, re.I)


def person(a):
    return (
        a
        and a["__typename"] == "User"
        and not matches(r"(-bot|\[bot\]|-upgrader)$", a["login"])
    )


def title(r):
    return re.sub(r"^\w+(?:\([^)]*\))?!?:\s*", "", r["title"])


def area(r):
    m = matches(r"^\w+\(([^)]+)\)", r["title"])
    a = re.sub("[^a-z0-9]", "", m[1].lower()) if m else "other"
    if matches("warehouse|^dwh", a) or matches(
        r"\b(warehouse|coverage audit|coverage.gaps.appendix|import source|source schema|sync their|sync profiles|synced tables|source users|syncs fail|schema.{0,15}disabled)\b",
        r["bodyText"][:450],
    ):
        return "warehouse"
    return a


def classify(r):
    t = title(r).lower()
    kind = re.split(r"[(:]", r["title"])[0].lower()
    body = re.split(
        r"How did you test|Release status|Automatic notifications|Agent context",
        r["bodyText"],
        flags=re.I,
    )[0]
    problem = clean(
        re.split(r"\nChanges\b", body, flags=re.I)[0].removeprefix("Problem")
    )[:650]
    if not problem or matches(
        r"^(revert|bump |update dependenc|clean up feature flag|promote .* to (ga|beta)|scaffold |fix typo)",
        t,
    ):
        return
    internal = matches(
        r"\b(ci|devex|hogli|ci:preflight|lint|build system|merge queue|test suite|test harness|developer tooling|shared librar\w*|flaky test|deflake|local dev|github actions)\b",
        r["title"],
    )
    severe = matches(
        r"\b(data loss|lost (?:data|events|rows)|los(?:e|ing) (?:data|events|rows)|dropped events|corrupt(?:ed|ion|s)?|cross[- ]tenant|cross[- ]project (?:access|leak)|unauthorized|outage|out of memory|oom(?:kill)?|deadlock|production incident|leak(?:ed|s|ing)? (?:secrets|tokens|credentials)|double[- ]charg\w+|permanently lost)\b",
        problem + " " + t,
    )
    measured = matches(
        r"\b\d+(?:\.\d+)?\s*(?:ms|s|seconds?|minutes?|hours?|gb|mb|rows|users|events|requests|teams|customers)\b|\d+%",
        problem,
    )
    beforeafter = matches(
        r"\d[\d,.]*\s*(?:ms|s|seconds?|minutes?|hours?|gb|mb|%)?\s*(?:→|->|down to|to)\s*~?\d",
        clean(body)[:1400],
    )
    if beforeafter:
        context = clean(body)[:1400][
            max(0, beforeafter.start() - 60) : beforeafter.start()
        ]
        beforeafter = matches(r"→|->|down to", beforeafter[0]) or (
            matches(
                r"\b(from|drops?|dropped|cuts?|falls?|fell|shrank|reduces?|reduced)\b",
                context,
            )
            and not matches(r"\bby\s*$", context)
        )
    documented = len(problem) > 80
    if kind == "feat" and matches(
        r"\b(staff.only|staff can.t|staff run|internal admin|management command|staff who|only staff)\b",
        body[:900],
    ):
        return 2, 3 if documented else 2, "Staff workflow"
    if internal and not matches(r"\b(travis-ci|circle-ci|ci tables)\b", r["title"]):
        level = (
            3
            if documented
            and matches(
                r"\b(block\w*|fail\w*|slow\w*|flak\w*|every|all teams|developers|engineers|waste\w*)\b",
                problem,
            )
            else 2
        )
        if level == 3 and beforeafter and measured:
            return 2, 4, "Tooling bottleneck with a numeric comparison"
        return (
            2,
            level,
            "Shared workflow friction" if level == 3 else "Developer tooling",
        )
    if kind in ("fix", "perf"):
        if matches(r"\b(copy|typo|wording|error message|tooltip|label text)\b", t):
            return 1, 1, "Presentation fix"
        if matches(
            r"\b(exit reason|report why|error classification|classify failures|show (?:setup )?guidance|tell users when|report unreachable|treat .{0,50} as an outage|distinguish .{0,60}(?:outage|credential|auth failure)|surface .{0,40}(?:errors?|guidance))\b", t
        ):
            return 1, 2, "Failure diagnosis"
        if (
            severe
            and documented
            and not matches(
                r"\b(hypothetical|theoretical|could potentially|may cause|might cause)\b",
                problem,
            )
        ):
            return 1, 4, "High-risk failure described · " + severe[0]
        if kind == "perf" and measured and beforeafter:
            return 1, 4, "Performance change with a numeric comparison"
        symptom = matches(
            r"\b(time[ -]?outs?|timed out|crash\w*|unavailable|duplicates?|silently|stuck|blocked|incorrect|missing data|regression|wrong results?|500s?|5xx|latency|backlog|fails? to (?:load|send|sync))\b",
            problem + " " + t,
        )
        if documented and symptom:
            return 1, 3, "Failure mode · " + symptom[0]
        if kind == "perf" and measured:
            return 1, 3, "Quantified performance problem"
        return (
            1,
            2 if documented else 1,
            "Documented fix" if documented else "Limited problem detail",
        )
    if kind == "feat" and matches(
        r"\b(badges?|tooltip|copy tweak|crown|avatar|cosmetic|icon|typo|spacing|rename|telemetry)\b",
        t,
    ):
        return 0, 1, "Presentation or instrumentation"
    if kind == "feat" and not matches(
        r"internal only|no user[- ]facing|does not change a user|no customer[- ]facing",
        problem,
    ):
        audience = matches(
            r"\b(users?|customers?|people|operators?|admins?|analysts?|teams?|developers?|organizations?)\b",
            problem,
        )
        barrier = matches(
            r"\b(cannot|can.t|couldn.t|unable|blocked|no way|had to|have to|manually|not possible|impossible|no longer|could not|without having to)\b",
            problem,
        )
        if matches(r"^(track |instrument |log |record .*event|emit )", t):
            return 0, 1, "Instrumentation"
        workflow = matches(
            r"\b(export|import|sync|connect|integrate|recover|restore|migrate|authenticate|schedule|create|upload|download|deploy|share|query|filter|delete|search|send|replay|edit|install|invite|transcri|access|configure|approve|revoke|merge|enable|disable|run|save|load|build|copy|compare|manage|debug|retry|pause|resume|read|write|add|support|allow|let|remove)\w*\b",
            t,
        )
        if audience and barrier and documented and workflow:
            if (
                r["closingIssuesReferences"]["nodes"]
                or matches(
                    r"\b(?:users?|customers?|teams?|admins?|people|you) can now\b",
                    body[:1200],
                )
            ) and matches(
                r"\b(export|import|sync|connect|integrate|recover|restore|migrate|authenticate|schedule|create|upload|download|deploy|share|query|filter|delete)\w*\b",
                t,
            ):
                return 0, 4, "Blocked workflow with issue or explicit delivery evidence"
            return 0, 3, "User barrier · " + barrier[0]
        return (
            0,
            2 if audience else 1,
            "User-facing change" if audience else "Feature with limited user evidence",
        )
    if kind == "refactor" and documented:
        return 2, 1, "Internal simplification"


def initiatives(rows):
    # Join explicit work chains across scopes and months. Generic mentions do not count.
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for r in rows:
        n = r["number"]
        links = [
            x["number"]
            for x in r["closingIssuesReferences"]["nodes"]
            if x["url"].startswith("https://github.com/PostHog/posthog/")
        ]
        links.extend(
            map(
                int,
                re.findall(
                    r"(?:part of|stacked (?:on|on top of)|depends on|follow[- ]up to|closes|fixes|resolves|tracked in)\s+(?:https://github.com/PostHog/posthog/(?:pull|issues)/|#)(\d+)\b",
                    r["bodyText"][:1400],
                    re.I,
                ),
            )
        )
        for k in links:
            a, b = find(n), find(k)
            parent[max(a, b)] = min(a, b)
    return {n: find(n) for n in list(parent)}


def portfolio(evidence):

    used = set()
    projects = set()
    chosen = []
    for e in sorted(evidence, key=lambda e: (-e["level"], -e["id"])):
        if e["group"] in used or e.get("project") in projects:
            continue
        if "project" in e:
            projects.add(e["project"])
        used.add(e["group"])
        chosen.append(e)
        if len(chosen) == 7:
            break
    return chosen


def terms(text):
    # Require specific vocabulary in both the review and a later patch.
    common = set(
        "could would should might maybe since instead consider fixed change changed changes update updated before after result return error first second other option example function string already check issue value values request response should added adding these those here there where which because still suggestion tests testing false default field class import using otherwise allow when needs remove removed async model object action files another".split()
    )
    return {
        v for v in re.findall(r"[a-z][a-z_0-9]{4,}", text.lower()) if v not in common
    }


def plus(file):
    return " ".join(
        line[1:] for line in (file["patch"] or "").splitlines() if line.startswith("+")
    )


def provenance(r):
    line = matches(r"(?m)^\s*Autonomy:\s*([^\n]+)", r["bodyText"])
    if line:
        if matches(r"^Fully autonomous[. ]*$", line[1]):
            return "Autonomous"
        if matches("human.driven", line[1]) and not matches(
            "fully autonomous", line[1]
        ):
            return "Human-directed AI"
    if matches(
        r"an AI agent wrote this PR for|agent.assisted|agent.drafted",
        r["bodyText"][:300],
    ):
        return "AI-assisted"
    return "Undisclosed"


def scoped_benchmark(r):
    body = r["bodyText"]
    enabled = matches(
        r"(?:self.hosted|docker.compose|hobby)[^\n]{0,65}(?:turns? it on|enables? it|enabled by default)",
        body,
    )
    paired = matches(
        r"\d+(?:\.\d+)?\s*(?:GB|MB|ms|seconds?)\s+\d+(?:\.\d+)?\s*(?:GB|MB|ms|seconds?)\b",
        body,
    )
    return enabled and paired and r["title"].startswith("perf")


def signals(r, reason):
    body = r["bodyText"].split("Release status")[0]
    if scoped_benchmark(r):
        return "Self-hosted benchmark"
    if "numeric comparison" in reason:
        return "Reported comparison"
    if r["closingIssuesReferences"]["nodes"]:
        return "Closing issue"
    if matches(
        r"\b(regression test|reproduced|reproducible|failed before|fails before|passes after|before the fix|verified on|confirmed on)\b",
        body,
    ):
        return "Reported check"
    return "Description"


def build():
    raw = [r for f in sorted(root.glob("*.json")) for r in load(f)]
    assert len(list(root.glob("*.json"))) == 46 and {
        f.name for f in root.glob("*.json")
    } == {f.name for f in threads.glob("*.json")}, "Incomplete calendar coverage"
    assert len(set(r["number"] for r in raw)) == len(raw)
    rows = [
        r for r in raw if start <= dt.datetime.fromisoformat(r["mergedAt"][:-1]) < end
    ]
    from verify import cited

    follow = root.parent / "follow"
    cache = root.parent / "files"
    projects = initiatives(rows)
    verified = 0
    counters = co.Counter()
    qualified = 0
    automated = 0
    pool = co.defaultdict(lambda: [[] for i in range(4)])
    reviews = {k: v for f in sorted(threads.glob("*.json")) for k, v in load(f).items()}
    authors = set()
    excluded = 0
    reverted = {
        int(n)
        for r in rows
        if matches("^revert", r["title"])
        for n in re.findall(r"(?:/pull/|#)(\d+)\b", r["bodyText"][:250])
    }
    for r in rows:
        a = r["author"]
        n = r["number"]
        date = r["mergedAt"][:10]
        counters[provenance(r)] += 1
        item = dict(id=n, title=title(r), date=date)
        if (
            person(a)
            and provenance(r) != "Autonomous"
            and not {"automated", "self-driving", "dependencies"}
            & {l["name"] for l in r["labels"]["nodes"]}
            and n not in reverted
            and not matches(r"Contributed by @[\w-]+ in #\d+", r["bodyText"])
        ):
            name = a["login"]
            authors.add(name)
            pool[name]
            result = classify(r)
            if (
                matches(
                    r"\b(review.hog|reviewhog|pr.review|review.agent|qa.swarm|review.bot|review automation|auto.review|pr.shepherd)\b",
                    r["title"],
                )
                and matches(
                    r"\b(automation|automated|automatic|reviewer|review bot|review agent|automatic reviews?|review rounds?|follow.ups?|runs?|pull requests?)\b",
                    r["bodyText"][:700],
                )
                and result
                and result[0] != 1
            ):
                result = (2, min(result[1], 3), "Review automation tooling")
                counters["tooling"] += 1
            if result:
                dim, level, reason = result
                period = (
                    dt.datetime.fromisoformat(r["mergedAt"][:-1]) - start
                ).days // 30
                item["origin"] = provenance(r)
                item["signal"] = signals(r, reason)
                item["reach"] = "Unconfirmed"
                if matches(
                    r"off by default|defaults? to off|switch is off|disabled by default",
                    r["bodyText"][:1100],
                ):
                    item["reach"] = "Opt-in"
                    if scoped_benchmark(r):
                        item["reach"] = "Self-hosted enabled"
                        level = 4
                        reason = "Paired measurements for an enabled self-hosted configuration"
                    else:
                        level = min(3, level)
                elif matches(
                    r"\b(staff.only|staff run|staff who|only staff)\b",
                    r["bodyText"][:900],
                ):
                    item["reach"] = "Staff"
                if matches(r"review automation tooling", reason):
                    item["origin"] += " · Tool author"
                if n in projects:
                    item["project"] = projects[n]
                issue = next(iter(r["closingIssuesReferences"]["nodes"]), None)
                if issue:
                    item["issue"] = issue["url"]
                item["confidence"] = "Medium" if level >= 2 else "Low"
                pool[name][dim].append(
                    dict(
                        **item,
                        level=level,
                        reason=reason,
                        group=area(r) + "/" + str(period)
                    )
                )
        else:
            excluded += 1
        ctx = None
        for thread in reviews.get(str(n), []):
            if not thread["isResolved"] or not thread["comments"]["nodes"]:
                continue
            x = thread["comments"]["nodes"][0]
            u = x["author"]
            if (
                not person(u)
                or u == a
                or not person(a)
                or not (start.isoformat() + "Z" <= x["createdAt"] <= r["mergedAt"])
            ):
                continue
            text = clean(x["bodyText"])
            if len(text) < 65 or matches(r"^(nit\b|minor:|nits:|optional:|lgtm)", text):
                continue
            risk = matches(
                r"\b(crash\w*|corrupt\w*|race condition|data loss|leak\w*|deadlock|unauthorized|double[- ]count\w*|silently|regression|timeout|duplicates?|incorrect\w*)\b",
                text,
            )
            if matches(
                r"automated comment by|not written by a human|automated review by",
                text[:220],
            ):
                automated += 1
                continue
            assisted = bool(
                matches(
                    r"agent.drafted|AI.assisted|AI.drafted|drafted by|agent.assisted|reviewed by .*\bAI\b",
                    text[:220],
                )
            )
            if assisted:
                counters["assistedReviews"] += 1
            qualified += 1
            if ctx is None:
                f = follow / (str(n) + ".json")
                ctx = load(f)
                lookup = {t["comments"]["nodes"][0]["url"]: t for t in ctx["threads"]}
            t = lookup.get(x["url"])
            proof = {}
            level = 1
            reason = "Resolved only"
            confidence = "Low"
            if t:
                response = cited(t, ctx, r)
                if response:
                    sha, m = response
                    f = cache / (sha + ".json")
                    change = next(
                        (
                            z
                            for z in load(f)
                            if z["filename"] == t["path"] and z["patch"]
                        ),
                        None,
                    )
                    proof = dict(reply=m["url"], commit=sha)
                    level = 2
                    reason = "Author cited a later commit"
                    confidence = "Medium"
                    if change:
                        verified += 1
                        files = load(f)
                        shared = terms(text) & terms(plus(change))
                        relatedTest = any(
                            matches(r"(^|[./_])(tests?|spec)([./_]|$)", z["filename"])
                            and (terms(plus(z)) & shared)
                            for z in files
                        )
                        reply = m["bodyText"]
                        if matches(
                            r"\b(documented|documenting|kept the|by design|no code change|decided against|intentionally left|as intended)\b",
                            reply[:180],
                        ):
                            level = 1
                            reason = "Decision or clarification"
                            confidence = "Medium"
                        elif shared and matches(
                            r"\b(fix\w*|add\w*|chang\w*|implement\w*|done|updated|replaced|switched|removed|moved|now|went with|applied|addressed)\b",
                            reply,
                        ):
                            level = 4 if risk and relatedTest else 3
                            reason = "Reply and matching patch" + (
                                " with related test edits" if relatedTest else ""
                            )
                            confidence = "High"

                        else:
                            reason = "Same file, suggestion unconfirmed"
                elif any(
                    m["author"] == {"login": a["login"]}
                    and x["createdAt"] < m["createdAt"] <= r["mergedAt"]
                    and matches(
                        r"^(fixed|addressed|implemented|changed|updated|added|done)\b",
                        m["bodyText"],
                    )
                    for m in t["comments"]["nodes"][1:]
                ):
                    level = 2
                    reason = "Author reported a change"
                    confidence = "Medium"
            if t:
                for reply in t["comments"]["nodes"][1:]:
                    if (
                        reply["author"] == {"login": a["login"]}
                        and x["createdAt"] < reply["createdAt"] <= r["mergedAt"]
                    ):
                        proof.setdefault("reply", reply["url"])
                        if matches(
                            r"^(not changed|no change|won't fix|by design|keeping|leaving as|intentionally|disagree)",
                            reply["bodyText"].strip(),
                        ):
                            level = 1
                            reason = "Declined or retained behavior"
                            confidence = "Low"
                            break
            proof["origin"] = "AI-assisted" if assisted else "Undisclosed"
            proof["signal"] = (
                "Matching patch"
                if level >= 3
                else "Follow-up" if level == 2 else "Discussion"
            )
            if matches(
                r"\b(docstrings?|add (?:one |a )?sentence|clarify|documentation|typo|spelling|wording|rename|nitpick|indentation|formatting|readme|grammar)\b",
                text,
            ):
                level = min(level, 2)
                proof["signal"] = "Documentation"
                confidence = "Medium" if level == 2 else "Low"
                reason = "Documentation or style · " + reason
            if level >= 3:
                counters["aligned"] += 1
            pool[u["login"]][3].append(
                dict(
                    id=n,
                    title=title(r),
                    date=date,
                    level=level,
                    reason=reason + " · @" + a["login"],
                    confidence=confidence,
                    group=a["login"],
                    link=x["url"],
                    **proof
                )
            )
    people = []
    for name, dims in sorted(pool.items()):
        picks = list(map(portfolio, dims))
        scores = [
            sum(w * e["level"] / 4 for w, e in zip([30, 25, 20, 15, 10], p))
            for p in picks
        ]
        if any(scores):
            people.append(dict(name=name, scores=scores, picks=picks))
    notes = (
        load(P(__file__).with_name("notes.json"))
        if P(__file__).with_name("notes.json").exists()
        else {}
    )
    for p in people:
        note = notes.get(p["name"])
        if note and set(note["refs"]) <= set(
            e["id"] for picks in p["picks"] for e in picks
        ):
            p.update(note)
    audits = load(P(__file__).with_name("audit.json"))
    for p in people:
        for items in p["picks"][:3]:
            for e in items:
                if str(e["id"]) in audits:
                    e.update(audits[str(e["id"])])
    data = dict(
        counts=dict(counters),
        automated=automated,
        qualified=qualified,
        verified=verified,
        linked=len(set(projects[r["number"]] for r in rows if r["number"] in projects)),
        last=max(r["mergedAt"] for r in rows),
        start=start.isoformat() + "Z",
        end=end.isoformat() + "Z",
        count=len(rows),
        excluded=excluded,
        authors=len(authors),
        threads=len(reviews),
        people=people,
    )
    target.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    print({k: v for k, v in data.items() if k != "people"})
    for p in sorted(
        people, key=lambda p: -sum(w * s for w, s in zip([35, 30, 20, 15], p["scores"]))
    )[:10]:
        print(p["name"], p["scores"])


if __name__ == "__main__":
    build()
