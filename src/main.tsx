import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  adjust,
  colors,
  defaults,
  dimensions,
  rank,
  portfolio,
  slots,
  capacity,
  type Snapshot,
  type Item,
} from "./model";
import "./style.css";

const base = "https://github.com/PostHog/posthog";
const format = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const stamp = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const presets = [
  defaults,
  [65, 15, 10, 10],
  [15, 65, 10, 10],
  [15, 15, 35, 35],
];
const labels = [
  "Balanced",
  "Product focus",
  "Reliability focus",
  "Team enablement",
];
const pct = (a: number, b: number) => ((100 * a) / b).toFixed(1) + "%";
function Evidence({
  item,
  index,
  size,
}: {
  item: Item;
  index: number;
  size: number;
}) {
  const href = item.link || base + "/pull/" + item.id;
  return (
    <article className="item">
      <div className="meta">
        <span>
          #{item.id} · {stamp(item.date)} · {item.confidence} confidence
        </span>
        <b>
          {item.level}/4 × {format((100 * slots[index]) / capacity(size))} ={" "}
          {format((25 * item.level * slots[index]) / capacity(size))} pts
        </b>
      </div>
      <a href={href} target="_blank" rel="noreferrer">
        <strong>{item.title} ↗</strong>
      </a>
      <small>{item.reason}</small>
      {item.audit && <p className="audit">{item.audit}</p>}
      <div className="proof">
        {!item.link && (
          <a href={href + "/files"} target="_blank" rel="noreferrer">
            Code changes ↗
          </a>
        )}
        {item.issue && (
          <a href={item.issue} target="_blank" rel="noreferrer">
            Closing issue ↗
          </a>
        )}
        {item.reply && (
          <a href={item.reply} target="_blank" rel="noreferrer">
            Author reply ↗
          </a>
        )}
        {item.commit && (
          <a
            href={base + "/commit/" + item.commit}
            target="_blank"
            rel="noreferrer"
          >
            Commit {item.commit.slice(0, 7)} ↗
          </a>
        )}
        {item.project &&
          item.project !== item.id &&
          !item.issue?.endsWith("/" + item.project) && (
            <a
              href={base + "/issues/" + item.project}
              target="_blank"
              rel="noreferrer"
            >
              Related work #{item.project} ↗
            </a>
          )}
      </div>
    </article>
  );
}
function App({ data: d }: { data: Snapshot }) {
  const [weights, set] = useState(defaults),
    [selected, select] = useState(""),
    [dim, show] = useState(-1);
  const drag = useRef<number[] | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [size, setSize] = useState(5);
  const analysis = useRef<HTMLDialogElement>(null);
  const people = d.people.map((p) => portfolio(p, size));
  const ranked = rank(people, weights),
    top = ranked.slice(0, 5),
    baseline = rank(people, defaults);
  const active = top.find((p) => p.name === selected) || top[0];
  const points = active.scores.map((v, i) => (v * weights[i]) / 100);
  const focus = dim < 0 ? points.indexOf(Math.max(...points)) : dim;
  const stable = active.robust;
  const ordered = [...d.people].sort((a, b) => b.robust.top - a.robust.top);
  const custom = weights.join() !== defaults.join();
  const choose = (w: number[]) => {
    set(w);
    select("");
    show(-1);
  };
  const lead = active.picks
    .map((p, i) => ({ e: p[0], v: points[i] }))
    .filter((x) => x.e && x.v)
    .sort((a, b) => b.v - a.v)
    .slice(0, 2);
  return (
    <main>
      <header>
        <div className="brand">
          <svg viewBox="0 0 32 32" width="28" aria-hidden>
            <rect x="1" y="16" width="8" height="14" rx="2" fill={colors[0]} />
            <rect x="12" y="8" width="8" height="22" rx="2" fill={colors[0]} />
            <rect x="23" y="1" width="8" height="29" rx="2" fill={colors[0]} />
          </svg>
          <a href={base} target="_blank" rel="noreferrer">
            PostHog / posthog ↗
          </a>
        </div>
        <button className="method" onClick={() => modal.current?.showModal()}>
          How scoring works <span>ⓘ</span>
        </button>
      </header>
      <section className="intro">
        <div>
          <h1>Engineering impact</h1>
          <p>
            {format(d.count)} merged PRs · {d.people.length} scored contributors
            · Last merge {stamp(d.last)}
          </p>
        </div>
        <div className="period">
          <small>90-DAY SNAPSHOT · UTC</small>
          <strong>
            {stamp(d.start)} – {stamp(d.end)}, {d.end.slice(0, 4)}
          </strong>
        </div>
      </section>
      <section className="panel controls">
        <div className="line">
          <h2>Impact weights</h2>
          <select
            aria-label="Weight preset"
            value={presets.findIndex((w) => w.join() === weights.join())}
            onChange={(e) => choose(presets[+e.target.value])}
          >
            {labels.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
            <option value="-1" disabled>
              Custom mix
            </option>
          </select>
          <label className="size">
            Examples per dimension{" "}
            <select
              aria-label="Examples per dimension"
              value={size}
              onChange={(e) => {
                setSize(+e.target.value);
                select("");
                show(-1);
              }}
            >
              {[3, 5, 7].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button
            className="reset"
            onClick={() => {
              setSize(5);
              choose(defaults);
            }}
          >
            ↺ Reset
          </button>
        </div>
        <div className="sliders">
          {dimensions.map((l, i) => (
            <label key={l}>
              <span>
                <i style={{ background: colors[i] }} />
                {l}
                <b>{weights[i]}%</b>
              </span>
              <input
                aria-label={l}
                aria-valuetext={weights[i] + " percent"}
                type="range"
                value={weights[i]}
                min="0"
                max="100"
                style={{
                  background:
                    "linear-gradient(to right," +
                    colors[i] +
                    " " +
                    weights[i] +
                    "%,#e4e8e7 0)",
                  color: colors[i],
                }}
                onPointerDown={() => (drag.current = weights)}
                onLostPointerCapture={() => (drag.current = null)}
                onKeyDown={() => (drag.current = null)}
                onChange={(e) =>
                  choose(adjust(drag.current || weights, i, +e.target.value))
                }
              />
            </label>
          ))}
        </div>
      </section>
      <div className="layout">
        <section className="panel ranking">
          <div className="line">
            <h2>Top five</h2>
            <button
              className="study"
              onClick={() => analysis.current?.showModal()}
            >
              Rank stability ↗
            </button>
            <small>
              {custom ? "Change vs. balanced" : "Weighted score / 100"}
            </small>
          </div>
          {top.map((p, i) => {
            const delta = baseline.findIndex((x) => x.name === p.name) - i;
            return (
              <button
                key={p.name}
                aria-pressed={active.name === p.name}
                className="row"
                onClick={() => {
                  select(p.name);
                  show(-1);
                }}
              >
                <span className="num">{i + 1}</span>
                <span className="identity">
                  <strong>@{p.name}</strong>
                  <span className="bar">
                    {p.scores.map((v, j) => (
                      <span
                        key={j}
                        style={{
                          background: colors[j],
                          width: (v * weights[j]) / 100 + "%",
                        }}
                      />
                    ))}
                  </span>
                </span>
                <span
                  className="freq"
                  title="Share of scenarios in the top five"
                >
                  {pct(p.robust.top, d.trials)}
                  <small>top five</small>
                </span>
                <span className="total">
                  {p.total.toFixed(1)}
                  {custom && (
                    <small>
                      {delta > 0
                        ? "↑ " + delta
                        : delta < 0
                          ? "↓ " + -delta
                          : "—"}
                    </small>
                  )}
                </span>
                <span>›</span>
              </button>
            );
          })}
          <small className="hint">
            Percentages show top-five frequency across {format(d.trials)}{" "}
            scenarios.
          </small>
        </section>
        <section className="panel detail">
          <div className="line">
            <h2>@{active.name}</h2>
            <button
              className="study stable"
              onClick={() => analysis.current?.showModal()}
            >
              Median rank #{stable.range[1]} ↗
            </button>
            <strong>
              {active.total.toFixed(1)} <small>/ 100</small>
            </strong>
          </div>
          <p className="summary">
            {active.summary || lead.map((x) => x.e.title).join(" · ")}{" "}
            {active.refs?.map((id) => (
              <a
                key={id}
                target="_blank"
                rel="noreferrer"
                href={base + "/pull/" + id}
              >
                #{id}{" "}
              </a>
            ))}
          </p>
          <div className="tabs">
            {dimensions.map((name, i) => (
              <button
                key={i}
                onClick={() => show(i)}
                aria-pressed={focus === i}
                style={{ borderColor: focus === i ? colors[i] : "transparent" }}
              >
                <small>{name}</small>
                <strong style={{ color: colors[i] }}>
                  {format(active.scores[i])}
                </strong>
              </button>
            ))}
          </div>
          <div className="math">
            {dimensions[focus]} · {format(active.scores[focus])} ×{" "}
            {weights[focus]}% = {format(points[focus])} weighted points
          </div>
          <div
            className="list"
            key={active.name + focus + size}
            tabIndex={0}
            aria-label="Scored evidence"
          >
            {active.picks[focus].map((item, i) => (
              <Evidence key={item.id} item={item} index={i} size={size} />
            ))}
            {!active.picks[focus].length && (
              <p>No qualifying evidence in this dimension.</p>
            )}
          </div>
        </section>
      </div>
      <footer>
        Public GitHub evidence only. Scores reflect documented work and review
        signals. They cannot establish business outcomes or individual
        performance.
      </footer>
      <dialog ref={analysis} aria-label="Rank stability">
        <div className="line">
          <h2>Rank stability</h2>
          <button className="method" onClick={() => analysis.current?.close()}>
            Close ×
          </button>
        </div>
        <p>
          <b>@{active.name}</b> finished in the top five in{" "}
          <b>
            {format(stable.top)} of {format(d.trials)}
          </b>{" "}
          scenarios and ranked first in {format(stable.wins)}. The middle 80% of
          ranks ran from #{stable.range[0]} to #{stable.range[2]}.
        </p>
        <h3>What if we count more examples?</h3>
        <div className="sensitivity">
          {[3, 5, 7].map((k, j) => (
            <div key={k}>
              <small>{k} examples</small>
              <strong>{pct(stable.sizes[j], d.trials / 3)} top five</strong>
              <small>Balanced rank #{stable.balanced[j]}</small>
            </div>
          ))}
        </div>
        <h3>Most frequent top-five appearances</h3>
        <table>
          <thead>
            <tr>
              <th>Contributor</th>
              <th>Median</th>
              <th>Top five</th>
              <th>First</th>
            </tr>
          </thead>
          <tbody>
            {ordered.slice(0, 10).map((p) => (
              <tr
                key={p.name}
                className={p.name === active.name ? "current" : ""}
              >
                <td>@{p.name}</td>
                <td>#{p.robust.range[1]}</td>
                <td>{pct(p.robust.top, d.trials)}</td>
                <td>{pct(p.robust.wins, d.trials)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Each of 2,909 weight combinations gets equal weight. Every dimension
          ranges from 10% to 65% in 2.5-point steps, totaling 100%. We repeat
          the grid with 3, 5 and 7 examples. Equal scores use alphabetical
          handles.
        </p>
        <p>
          These frequencies describe sensitivity to our choices. They stay fixed
          as you move sliders and do not measure the probability that a person
          had more impact. Scenarios outside the grid are excluded.
        </p>
      </dialog>
      <dialog ref={modal}>
        <div className="line">
          <h2>How scoring works</h2>
          <button className="method" onClick={() => modal.current?.close()}>
            Close ×
          </button>
        </div>
        <p>
          Impact here means removing product barriers, reducing operational
          risk, improving shared tools and helping peers. Each score is a proxy
          based on evidence in merged pull requests.
        </p>
        <h3>From evidence to points</h3>
        <p>
          For each person and dimension, keep the strongest example per group.
          Take up to 3, 5 or 7 examples. Higher PR numbers break level ties.
          Position weights are 30, 25, 20, 15, 10, 7 and 5. Normalize the
          selected slots to 100, then multiply each by its level divided by
          four. Empty slots earn zero. Displayed numbers are rounded.
        </p>
        <p>
          Each authored dimension allows one example per scope per 30-day
          interval, and one per linked initiative across all intervals. Common
          warehouse scopes are grouped. Explicit dependencies, follow-ups and
          shared closing issues connect related PRs. Each reviewer gets one
          example per colleague. These limits can undercount specialists.
        </p>
        <p>
          Multiply each dimension by its slider percentage and sum. Changing a
          slider redistributes the remaining weight proportionally, with
          rounding to whole percentages. Rank uses full scores to ten decimal
          places, then alphabetical handles. Arrows compare rank with balanced
          weights at the same example count.
        </p>
        <h3>Evidence rules</h3>
        <p>
          Rules read titles, PR descriptions and issue links. Each authored PR
          gets at most one dimension. The labels below summarize the rules. Open
          a score tab and follow its links to audit the examples.
        </p>
        <p>
          <b>Product.</b> Feature → user context → documented barrier → specific
          workflow with a closing issue or an explicit “can now” statement.
          Presentation changes have a low ceiling.
        </p>
        <p>
          <b>Reliability.</b> Fix → documented problem → specific failure or
          measured bottleneck → high-risk scenario or performance comparison.
          These are reported risks, including hypothetical failures.
        </p>
        <p>
          <b>Leverage.</b> Refactor → shared tools → documented workflow
          friction → quantified comparison. Staff workflows count here. Tooling
          takes priority over other categories.
        </p>
        <p>
          <b>Collaboration.</b> A resolved inline thread opened on someone
          else’s PR before merge, at least 65 characters, excluding common
          nitpick prefixes. Level 1 for resolution alone, 2 for reported change
          or cited commit, 3 when the cited later commit changed the reviewed
          file, 4 when risk language and test edits also appear. Documentation
          and style score at most 2. {format(d.verified)} of{" "}
          {format(d.qualified)} eligible threads had matching file evidence. We
          removed {d.automated} explicitly automated openers.
        </p>
        <h3>How strong is the evidence?</h3>
        <p>
          High means a specific change was checked in the merged patch or a
          review was matched to a later commit on the same file. Medium means a
          described change, reported measurement or author acknowledgment. Low
          indicates limited context. Confidence describes evidence for the
          change, not its reach. Labels add no points. Feature rollouts
          explicitly described as off by default are capped at level 2.
        </p>
        <p>
          Test edits may relate to other changes in the commit. We did not
          execute PostHog’s tests. GitHub cannot prove causation, and reviewers
          whose teammates omit commit references may receive less credit.
        </p>
        <h3>Coverage & limitations</h3>
        <p>
          {d.start} to {d.end} (exclusive). {format(d.count)} merged PRs.{" "}
          {format(d.excluded)} excluded from authorship for automation, missing
          attribution, explicit reposts or detected reverts. Last merge {d.last}
          . Review threads fetched on {format(d.threads)} candidate PRs across
          the calendar batches.
        </p>
        <p>
          Source code and the exact rules are available in the{" "}
          <a
            href="https://github.com/kumar-miskin/posthog-impact-explorer"
            target="_blank"
            rel="noreferrer"
          >
            project repository ↗
          </a>
          . GitHub user accounts can include outside contributors and
          AI-assisted work. Keyword rules can misread context and favor detailed
          writing. We cannot observe mentorship, actual adoption or revenue.
          Look at linked work before drawing conclusions.
        </p>
      </dialog>
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
fetch("./data.json")
  .then((r) => r.json())
  .then((data) => root.render(<App data={data} />))
  .catch(() =>
    root.render(<p>Snapshot unavailable. Please reload this page.</p>),
  );
