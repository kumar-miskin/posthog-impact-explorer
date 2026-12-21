# PostHog engineering impact

[Open the dashboard](https://kumar-miskin.github.io/posthog-impact-explorer/)

Which engineers show the strongest evidence of reducing user friction, protecting production, improving shared tooling and helping peers? Start with the balanced view. Change the weights to check whether the conclusion depends on your priorities. Select a person, then a dimension, to inspect the PRs or review threads that contribute points.

## Findings

The balanced top five are @haacked (83.3), @Gilbert09 (82.7), @rafaeelaudibert (79.1), @TueHaulund (79.0) and @webjunkie (72.3). The first four finish in the top five in at least 87% of the scenarios tested. Fifth place is particularly sensitive to assumptions. @webjunkie appears in 26.8% of top fives and @Piccirello in 31.6%. Reducing the example limit from five to three switches first place to @Gilbert09 at balanced weights.

## What the evidence establishes

* [Failed Kafka batches](https://github.com/PostHog/posthog/pull/133279/files) have regression coverage for stopping offset storage after a failure. This supports the recovery mechanism. The number of events saved is unknown.
* [Reddit Ads profile sync](https://github.com/PostHog/posthog/pull/149755/files) has a test for retaining retries following a failed request. The PR describes an actual outage.
* [A workflow filter](https://github.com/PostHog/posthog/pull/147153/files) has a test but defaults to off. The model caps this example at level 2 because rollout is uncertain.
* [The login build](https://github.com/PostHog/posthog/pull/149447) reportedly reduced reachable chunks. This is a build measurement, not field latency.

See [audit.json](scripts/audit.json) for selected change checks. These were prepared by the coding agent using PR descriptions and merged patches. High confidence means specific implementation evidence or review-to-file corroboration. Medium covers a described change, a reported measurement or an author acknowledgment. Low means limited evidence. Confidence is separate from points. PostHog tests were inspected, not run. No production access was used.

## Scope and validation

The UTC window starts 2026-09-22 19:08:18 and ends just before 2026-12-21 19:08:18. GitHub returned 20,463 merges over 91 intersecting calendar dates. The exact window contains 20,206 unique merged PRs, matching an independent GitHub search count. The newest merge and default branch commit both date to December 9. The analysis covers PRs merged into any branch. It does not score open PRs or direct commits.

The collector uses 46 non-overlapping calendar batches, checks each count against GitHub and rejects duplicate IDs. It fetches up to 15 labels and four closing issues per PR. A second pass paginates review threads for 2,914 calendar-window PRs with peer inline comments or more than 20 review records. Thread resolution is observed at collection, which may be later than the merge.

2,814 PRs are excluded from authorship for bot or missing accounts, automation labels, detected reverts or explicit reposts. Other PRs can earn zero. There are 176 scored accounts. Contributors can be external. Account attribution does not identify who designed or wrote every change.

## Scoring

The exact rules are in [score.py](scripts/score.py). They inspect the conventional title, first 650 characters of problem text, selected delivery phrases and review openers. Each authored change can earn credit in one dimension. The order favors shared tooling before fixes, features and internal refactors. Scores approximate strength of documented evidence. They are sensitive to description quality, keyword ambiguity and project scope naming.

* Product (35%) rewards a user barrier tied to a concrete action, with extra credit for selected workflows backed by issue closure or explicit availability language.
* Reliability (30%) looks for named failure modes, serious risks or performance comparisons. A risk may be hypothetical.
* Leverage (20%) looks for shared developer workflows and documented friction, with extra credit for numeric comparisons.
* Collaboration (15%) uses resolved peer inline threads opened before merge, with at least 65 characters and common nitpick prefixes filtered. Twenty-four explicitly automated openers were removed. Of 3,343 eligible threads, 1,125 have an author-cited later commit with a patch to the reviewed file. Level 1 for resolution alone, 2 for a reported change or cited commit, 3 for a matching file, 4 for a matching file with risk language in the review and test edits in that commit. Documentation and style are capped at 2. AI-assisted feedback can remain.

The follow-up pass reads the first six comments per thread, last 25 commits per PR and first 100 files per cited commit. A commit must follow the opener and precede or coincide with merge. These limits, unavailable patches and missing commit references can reduce credit. Test edits can be unrelated, and a same-file change does not establish causality.

Within each authored dimension, select at most one example per scope per 30-day period, merging common warehouse scopes. Also keep at most one per connected set of explicit dependencies, follow-ups, stacked PRs or shared issue references across the window. The linked component identifier is its lowest GitHub number. For collaboration take one per colleague. This can miss implicit relationships and undercount specialists.

## Stability experiment

Order by level, then descending PR number. Take 3, 5 (default) or 7 examples. Use the first corresponding slots of 30, 25, 20, 15, 10, 7, 5 normalized to sum to 100. Each slot earns level / 4 times its weight. Empty slots earn zero. Compute the weighted sum across dimensions and use alphabetical handles to break ties.

[stability.mjs](scripts/stability.mjs) enumerates all 2,909 combinations of weights from 10% to 65% in 2.5-point increments that sum to 100%. Each combination is run at all three limits. The 8,727 scenarios have equal weight. The figures describe sensitivity to these choices, not confidence intervals or probabilities of real performance. They are independent of the live sliders. They do not test alternative classifications or correct for missing data.

## Run locally

Use Node 22.18+ or 24+, npm, Python 3.9+ and an authenticated GitHub CLI for fresh data. The included snapshot works offline with a local server.

```sh
npm ci
node scripts/test.mjs
npx tsc
npm run dev
npm run build
```

To rebuild the data, use fresh cache folders for each run. GitHub metadata can change after the original snapshot.

```sh
END=2026-12-21T19:08:18Z
python3 scripts/collect.py cache/raw "$END"
python3 scripts/threads.py cache/raw cache/threads
python3 scripts/followup.py cache/threads cache/follow
python3 scripts/verify.py cache/raw cache/follow cache/files
python3 scripts/score.py cache/raw cache/threads public/data.json "$END"
node scripts/stability.mjs
node scripts/test.mjs
```

Only the static build goes into docs for GitHub Pages. No GitHub credentials, raw caches or agent transcripts are needed by the site.
