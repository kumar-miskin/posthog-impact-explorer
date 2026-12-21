# PostHog engineering impact

[Open the dashboard](https://kumar-miskin.github.io/posthog-impact-explorer/)

Which engineers show the strongest evidence of reducing user friction, protecting production, improving shared tooling and helping peers? Start with the balanced view. Change the weights to check whether the conclusion depends on your priorities. Select a person, then a dimension, to inspect the PRs or review threads that contribute points.

## Executive summary

At the default weights and five examples, @haacked leads four models and @Gilbert09 leads No reviews. Only @haacked is among the first five in every model. Fifth place in Evidence is tied. A leader reviewing the shortlist should examine both contributions before drawing conclusions from that position.

The summary follows the live settings. Select a name to inspect its evidence or a numbered cell to switch to that model and contributor. Each row gives one example from a dimension with positive weight. The summary compares five models at one setting. The percentages beside the ranked names measure top-five frequency across 8,727 settings within the selected model.

## Findings

The Evidence model puts @haacked first at 83.31, followed by @Gilbert09 at 80.06, @TueHaulund at 79.00 and @rafaeelaudibert at 76.31. @dmarchuk and @Piccirello tie at 71.3125. The dashboard displays both at #5.

Open **Compare models** to inspect every contributor. Select a cell to see that person's evidence under the chosen model. The table below uses 35/30/20/15 weights and five examples.

| Contributor | Evidence | Outcomes | No reviews | Specialist | Conservative |
|---|---:|---:|---:|---:|---:|
| @haacked | 1 | 1 | 2 | 1 | 1 |
| @Gilbert09 | 2 | 6 | 1 | 2 | 3 |
| @TueHaulund | 3 | 3 | 6 | 4 | 2 |
| @rafaeelaudibert | 4 | 2 | 7 | 7 | 4 |
| @dmarchuk | 5 | 12 | 3 | 5 | 8 |
| @Piccirello | 6 | 7 | 11 | 14 | 5 |
| @pauldambra | 7 | 5 | 4 | 6 | 9 |
| @webjunkie | 8 | 9 | 10 | 18 | 6 |
| @mariusandra | 12 | 4 | 36 | 3 | 7 |

The No reviews model ties @dmarchuk and @pauldambra. The comparison table and stability counts break ties alphabetically. The main ranking shares positions and displays up to eight people when ties cross fifth place.

## What each model tests

Each model uses the same examples and positions. This isolates the effect of assumptions on a fixed set of contributions. Compare rank across models because score scales differ. All coefficients are illustrative judgment calls.

* Evidence uses the base levels and a weighted mean.
* Outcomes emphasizes reported comparisons and corroborating records. A paired self-hosted benchmark, reported numeric comparison or matching review patch keeps full credit. Closing issues and reported checks retain 85%. Other examples and opt-in changes retain 65%. This can reward detailed reporting. Issue closure does not demonstrate adoption.
* No reviews tests sensitivity to incomplete review records by removing collaboration for everyone and normalizing the three remaining weights. A 100% collaboration setting falls back to equal authored weights. No missing reviews are invented.
* Specialist uses a weighted fourth-power mean. Raise each score to the fourth power, average with the chosen weights and take the fourth root. A strong dimension can compensate for weaker dimensions. Bar segments allocate the total in proportion to weighted fourth powers. This is a sensitivity test, not a role classification.
* Conservative keeps full credit for matched review patches, 80% for other levels 2–4 and 50% for level 1. Opt-in changes receive 60%. Selective manual confidence annotations have no direct effect. This model tends to favor reviewers with attributable follow-ups.

## What the evidence establishes

* Compare [Shopify guidance](https://github.com/PostHog/posthog/pull/106582/files) and [Aircall error handling](https://github.com/PostHog/posthog/pull/135943/files) with [webhook retention](https://github.com/PostHog/posthog/pull/134014/files). The first two help users diagnose failures. The third includes tests that guard against premature deletion. The scoring rule applies to all authors.

* [Failed Kafka batches](https://github.com/PostHog/posthog/pull/133279/files) have regression coverage for stopping offset storage after a failure. This supports the recovery mechanism. The number of events saved is unknown.
* [Reddit Ads profile sync](https://github.com/PostHog/posthog/pull/149755/files) has a test for retaining retries following a failed request. The PR describes an actual outage.
* [A workflow filter](https://github.com/PostHog/posthog/pull/147153/files) has a test but defaults to off. The model caps this example at level 3 because rollout is uncertain.
* [Celery memory use](https://github.com/PostHog/posthog/pull/131568/files) is a deployment-specific exception. The self-hosted Compose configuration enables the setting. The PR reports 3.07 vs 2.51 GB at 15 minutes. Cloud use is opt-in. The classifier checks for a self-hosted enablement statement and paired measurements in performance PRs.
* [The login build](https://github.com/PostHog/posthog/pull/149447) reportedly reduced reachable chunks. This is a build measurement, not field latency.

See [audit.json](scripts/audit.json) for selected change checks. These were prepared by the coding agent using PR descriptions and merged patches. High confidence means specific implementation evidence or review-to-file corroboration. Medium covers a described change, a reported measurement or an author acknowledgment. Low means limited evidence. Confidence is separate from points. PostHog tests were inspected, not run. No production access was used.

## Scope and validation

The UTC window starts 2026-09-22 19:08:18 and ends just before 2026-12-21 19:08:18. GitHub returned 20,463 merges over 91 intersecting calendar dates. The exact window contains 20,206 unique merged PRs, matching an independent GitHub search count. The newest merge and default branch commit both date to December 9. The analysis covers PRs merged into any branch. It does not score open PRs or direct commits.

The collector uses 46 non-overlapping calendar batches, checks each count against GitHub and rejects duplicate IDs. It fetches up to 15 labels and four closing issues per PR. A second pass paginates review threads for 2,914 calendar-window PRs with peer inline comments or more than 20 review records. Thread resolution is observed at collection, which may be later than the merge.

4,435 PRs are excluded from authorship for bot or missing accounts, automation labels, explicit autonomous declarations, detected reverts or explicit reposts. Other PRs can earn zero. There are 176 scored accounts. Contributors can be external. Account attribution does not identify who designed or wrote every change.

Of 20,206 merges, 2,977 had an explicit fully autonomous marker, overlapping other exclusions. Human-directed and undisclosed work remains eligible. We route eligible review automation features to leverage, separate from automated feedback. This recognizes building tools without attributing bot comments to an individual. A label cannot establish who designed the automation or how it was used.

## Scoring

The exact rules are in [score.py](scripts/score.py). They inspect the conventional title, first 650 characters of problem text, selected delivery phrases and review openers. Each authored change can earn credit in one dimension. The order favors shared tooling before fixes, features and internal refactors. Scores approximate strength of documented evidence. They are sensitive to description quality, keyword ambiguity and project scope naming.

* Product (35%) rewards a user barrier tied to a concrete action, with extra credit for selected workflows backed by issue closure or explicit availability language.
* Reliability (30%) looks for named failure modes, serious risks or performance comparisons. Diagnosis and guidance title patterns are capped at level 2 before checking risk keywords. A risk may be hypothetical.
* Leverage (20%) looks for shared developer workflows and documented friction, with extra credit for numeric comparisons.
* Collaboration (15%) uses resolved peer inline threads opened before merge, with at least 65 characters and common nitpick prefixes filtered. Twenty-four explicitly automated openers were removed. Of 3,343 eligible threads, 1,125 have an author-cited later commit with a patch to the reviewed file. Level 1 for resolution alone, 2 for a reported change or cited commit, 3 for action language plus a shared term between the suggestion and added lines in the reviewed file, 4 for risk language and shared terminology in test edits as well. 894 threads reached levels 3–4. Detected declines or retained behavior get at most 1. Documentation and style are capped at 2. AI-assisted feedback can remain.

The follow-up pass reads the first six comments per thread, last 25 commits per PR and first 100 files per cited commit. A commit must follow the opener and precede or coincide with merge. These limits, unavailable patches and missing commit references can reduce credit. Test edits can be unrelated, and a same-file change does not establish causality.

Within each authored dimension, select at most one example per scope per 30-day period, merging common warehouse scopes. Also keep at most one per connected set of explicit dependencies, follow-ups, stacked PRs or shared issue references across the window. The linked component identifier is its lowest GitHub number. For collaboration take one per colleague. This can miss implicit relationships and undercount specialists.

## Stability experiment

Order by level, then descending PR number. Take 3, 5 (default) or 7 examples. Use the first corresponding slots of 30, 25, 20, 15, 10, 7, 5 normalized to sum to 100. Each slot earns level / 4 times its weight. Empty slots earn zero. Compute the weighted sum across dimensions and use alphabetical handles to break ties.

[stability.mjs](scripts/stability.mjs) enumerates all 2,909 combinations of weights from 10% to 65% in 2.5-point increments that sum to 100%. Each combination is run at all three limits. Each of the five models uses the same 8,727 equally weighted settings, for 43,635 evaluations. No reviews renormalizes the grid, so some effective weights repeat. Frequencies count five positions, including alphabetical tie breaks. The figures describe sensitivity to these choices, not confidence intervals or probabilities of real performance. They are independent of the live sliders. They do not test alternative classifications or correct for missing data.

## Run locally

Use Node 22.18+ or 24+, npm, Python 3.9+ and an authenticated GitHub CLI for fresh data. The included snapshot works offline with a local server.

```sh
npm ci
node scripts/test.mjs
python3 scripts/check_counts.py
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
python3 scripts/check_diagnosis.py cache/raw
node scripts/stability.mjs
node scripts/test.mjs
python3 scripts/check_counts.py
```

Only the static build goes into docs for GitHub Pages. No GitHub credentials, raw caches or agent transcripts are needed by the site.
