# PostHog engineering impact

[Open the dashboard](https://kumar-miskin.github.io/posthog-impact-explorer/)

Which engineers show the strongest evidence of reducing user friction, protecting production, improving shared tooling and helping peers? Start with the balanced view. Change the weights to check whether the conclusion depends on your priorities. Select a person, then a dimension, to inspect the PRs or review threads that contribute points.

## Findings

The balanced top five are @haacked, @Gilbert09, @pauldambra, @TueHaulund and @rafaeelaudibert. @haacked, @pauldambra and @TueHaulund appear in all four presets. Product focus puts @Gilbert09 first. Team enablement brings @Piccirello into the top five. Small score differences do not establish performance differences.

## Scope and validation

The UTC window starts 2026-09-22 19:08:18 and ends just before 2026-12-21 19:08:18. GitHub returned 20,463 merges over 91 intersecting calendar dates. The exact window contains 20,206 unique merged PRs, matching an independent GitHub search count. The newest merge and default branch commit both date to December 9. The analysis covers PRs merged into any branch. It does not score open PRs or direct commits.

The collector uses 46 non-overlapping calendar batches, checks each count against GitHub and rejects duplicate IDs. It fetches up to 15 labels and four closing issues per PR. A second pass paginates review threads for 2,914 calendar-window PRs with peer inline comments or more than 20 review records. Thread resolution is observed at collection, which may be later than the merge.

2,814 PRs are excluded from authorship for bot or missing accounts, automation labels, detected reverts or explicit reposts. Other PRs can earn zero. There are 176 scored accounts. Contributors can be external. Account attribution does not identify who designed or wrote every change.

## Scoring

The exact rules are in [score.py](scripts/score.py). They inspect the conventional title, first 650 characters of problem text, selected delivery phrases and review openers. Each authored change can earn credit in one dimension. The order favors shared tooling before fixes, features and internal refactors. Scores approximate strength of documented evidence. They are sensitive to description quality, keyword ambiguity and project scope naming.

* Product (35%) rewards a user barrier tied to a concrete action, with extra credit for selected workflows backed by issue closure or explicit availability language.
* Reliability (30%) looks for named failure modes, serious risks or performance comparisons. A risk may be hypothetical.
* Leverage (20%) looks for shared developer workflows and documented friction, with extra credit for numeric comparisons.
* Collaboration (15%) uses resolved peer inline threads initiated before merge with at least 65 characters, filtering common nitpick prefixes. Risk and action language add credit. Resolution alone cannot prove influence.

Take one strongest example per scope per 30-day interval per authored dimension, combining common warehouse scopes. For collaboration take one per colleague. Keep five per dimension, ordering equal levels by descending PR number. Levels 1–4 earn a quarter to all of each slot's 30, 25, 20, 15 or 10 points. Missing slots earn zero. A weighted sum produces the ranking with alphabetical tie breaks. Saturation reduces volume incentives but can favor broad contributors and create ties. The summaries in notes.json are manually checked annotations and do not affect scores.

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
python3 scripts/score.py cache/raw cache/threads public/data.json "$END"
node scripts/test.mjs
```

Only the static build goes into docs for GitHub Pages. No GitHub credentials, raw caches or agent transcripts are needed by the site.
