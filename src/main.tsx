import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  adjust,
  brief,
  methods,
  explanations,
  effective,
  factor,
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
  method,
  item,
  index,
  size,
}: {
  method: number;
  item: Item;
  index: number;
  size: number;
}) {
  const multiplier = factor(item, method);
  const href = item.link || base + "/pull/" + item.id;
  return (
    <article className="item">
      <div className="meta">
        <span>
          #{item.id} · {stamp(item.date)} · {item.confidence} confidence
        </span>
        <b>
          {item.level}/4 × {multiplier === 1 ? "" : multiplier + " × "}{" "}
          {format((100 * slots[index]) / capacity(size))} ={" "}
          {format(
            (25 * multiplier * item.level * slots[index]) / capacity(size),
          )}{" "}
          pts
        </b>
      </div>
      <a href={href} target="_blank" rel="noreferrer">
        <strong>{item.title} ↗</strong>
      </a>
      <small>
        {item.reason} · {item.signal}{!item.audit && !item.link && " · PR evidence"}
      </small>
      <div className="source">
        Attribution · {item.origin}
        {item.reach && " · Reach · " + item.reach}
      </div>
      {item.audit && <p className="audit"><b>Patch checked · </b>{item.audit}</p>}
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
const examples: Record<number, string> = {
  133279: "Kept failed Kafka batches eligible for replay",
  149755: "Kept Reddit Ads syncs retryable after outages",
  143864: "Limited memory use during replay downloads",
  149447: "Removed 423 chunks from the login build graph",
  141312: "Protected cohorts when import files went missing",
  133145: "Enabled organization-wide key rotation",
  131568: "Reduced memory use in a self-hosted test",
  138567: "Prevented frozen pages from stalling CI",
  136566: "Added multipage PDF dashboard exports",
  106654: "Moved sandbox checks into the image build",
  141591: "Skipped unnecessary table compaction",
};
function example(items: Item[][], visible: number[]) {
  const eligible = items.flatMap((a, i) => (visible[i] > 0 && i < 3 ? a : []));
  const slot = visible.indexOf(Math.max(...visible));
  return (
    Object.entries(examples).find(([n]) =>
      eligible.some((e) => e.id === Number(n)),
    )?.[1] ||
    (items[slot][0]
      ? (slot === 3 ? "Reviewed · " : "") + items[slot][0].title
      : "No weighted examples")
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
  const [method, change] = useState(0),
    [query, search] = useState(""),
    [view, display] = useState("Rank");
  const compare = useRef<HTMLDialogElement>(null);
  const all = React.useMemo(
    () =>
      methods.map((_, m) =>
        rank(
          d.people.map((p) => portfolio(p, size, m)),
          weights,
          m,
        ),
      ),
    [weights, size, d],
  );
  const ranked = all[method],
    top = ranked.slice(0, 5),
    baseline = rank(
      d.people.map((p) => portfolio(p, size, method)),
      defaults,
      method,
    );
  const active = ranked.find((p) => p.name === selected) || top[0];
  const ew = effective(weights, method);
  const share = (v: number, i: number, sum: number) =>
    method === 3
      ? sum
        ? (Math.pow(v / sum, 4) * ew[i] * sum) / 100
        : 0
      : (v * ew[i]) / 100;
  const points = active.scores.map((v, i) => share(v, i, active.total));
  const insight = brief(all, method);
  const { first, leader, wins, shared, unanimous, gap, cutoff, other } =
    insight;
  const place = (group: typeof ranked, total: number) =>
    1 + group.findIndex(x => Math.abs(x.total - total) < 1e-9);
  const visible = ranked.filter(x => x.total >= top[4].total - 1e-9).slice(0, 8);
  const openCompare = () => {
    search("");
    display("Rank");
    compare.current?.showModal();
  };
  const inspect = (name: string) => {
    select(name);
    show(-1);
  };
  const nameButton = (name: string) => (
    <button key={name} onClick={() => inspect(name)}>
      @{name}
    </button>
  );
  const gapText = gap < 0.01 ? "Under 0.01" : format(gap);
  const rows = ranked
    .filter((p) =>
      p.name
        .toLowerCase()
        .includes(query.replace("@", "").trim().toLowerCase()),
    )
    .map((p) => ({
      p,
      positions: all.map((group) => group.findIndex((x) => x.name === p.name)),
    }));
  const activate = (m: number, name = "") => {
    change(m);
    select(name);
    show(-1);
    compare.current?.close();
  };
  const focus = dim < 0 ? points.indexOf(Math.max(...points)) : dim;
  const stable = active.robust;
  const ordered = [...ranked].sort((a, b) => b.robust.top - a.robust.top);
  const custom = weights.join() !== defaults.join();
  const choose = (w: number[]) => {
    set(w);
    show(-1);
  };
  const featured = active.refs?.[0];
  const evidence = active.picks[focus].map((item,index) => ({item,index}))
    .sort((a,b) => Number(b.item.id === featured) - Number(a.item.id === featured));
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
          <h1>Engineering impact</h1>
          <a href={base} target="_blank" rel="noreferrer">
            PostHog / posthog ↗
          </a>
        </div>
        <button
          className="compare"
          onClick={() => {
            search("");
            display("Rank");
            compare.current?.showModal();
          }}
        >
          Compare models ↗
        </button>
        <button className="method" onClick={() => modal.current?.showModal()}>
          How scoring works <span>ⓘ</span>
        </button>
      </header>
      <div className="context">
        <span>
          90 days · {stamp(d.start)} – {stamp(d.end)}, {d.end.slice(0, 4)} UTC
        </span>
        <span>
          {format(d.count)} merged PRs · {d.people.length} accounts · Latest available merge {stamp(d.last)}
        </span>
      </div>
      <section aria-label="Executive summary" className="executive">
        <div className="headline">
          <small>Executive summary · {methods[method]}</small>
          <h2>
            {first.length === 1 ? (
              <>{nameButton(leader.name)} ranks first</>
            ) : (
              <>{first.length} contributors tie for first</>
            )}
          </h2>
          <p>
            {first.length === 1 ? (
              <>
                {wins === 5 ? (
                  "First across all five models."
                ) : (
                  <>
                    First in {wins} of 5 models.
                    {other && (
                      <>
                        {" "}
                        {nameButton(other)} leads {5 - wins - shared === 1 ? "one model" : (5 - wins - shared) + " models"}.
                      </>
                    )}
                    {shared > 0 && (
                      <>
                        {" "}
                        {shared} {shared === 1 ? "model has" : "models have"} a
                        tie.
                      </>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                The top score is {leader.total.toFixed(1)}. Ties are listed
                alphabetically.
              </>
            )}
          </p>
        </div>
        <div className="consensus">
          <small>Top five in every model</small>
          {unanimous.length === 0 ? (
            <p>No contributor appears in all five lists.</p>
          ) : (
            unanimous.map((p) => (
              <div className="rankline" key={p.name}>
                {nameButton(p.name)}
                <span>
                  {p.places.map((rank, i) => (
                    <button
                      key={i}
                      className={
                        "place r" + rank + (i === method ? " chosen" : "")
                      }
                      title={methods[i] + " · #" + rank + " · @" + p.name}
                      aria-label={
                        methods[i] + ", rank " + rank + " for " + p.name
                      }
                      onClick={() => activate(i, p.name)}
                    >
                      {rank}
                    </button>
                  ))}
                </span>
              </div>
            ))
          )}
          <div className="rankline rankkey">
            <button onClick={openCompare}>Compare ↗</button>
            <span>
              {["Base", "Out", "No rev", "Spec", "Cons"].map((name, i) => (
                <button
                  key={i}
                  title={methods[i]}
                  aria-label={"Use " + methods[i]}
                  onClick={() => activate(i)}
                >
                  {name}
                </button>
              ))}
            </span>
          </div>
        </div>
        <div className="cutoff">
          <small>Fifth place · {methods[method]}</small>
          {gap < 1e-9 ? (
            <>
              <h2>
                {cutoff.length === 2
                  ? "Two-way tie"
                  : cutoff.length + "-way tie"}{" "}
                at {format(top[4].total)}
              </h2>
              <p>
                {cutoff.length === 2 ? (
                  <>
                    {nameButton(cutoff[0].name)} and{" "}
                    {nameButton(cutoff[1].name)} share the same score. Select either to inspect.
                  </>
                ) : (
                  <>
                    Compare all tied contributors.{" "}
                    <button onClick={openCompare}>See all ranks ↗</button>
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <h2>{gapText} points separate #5 and #6</h2>
              <p>
                {nameButton(top[4].name)} ranks ahead of{" "}
                {nameButton(ranked[5].name)}.
              </p>
            </>
          )}
        </div>
      </section>
      <section className="panel controls">
        <div className="line">
          <label className="model">
            Model{" "}
            <select
              aria-label="Scoring model"
              value={method}
              onChange={(e) => activate(+e.target.value, selected)}
            >
              {methods.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <b className="weightlabel">Weights</b>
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
              change(0);
              select("");
              setSize(5);
              choose(defaults);
            }}
          >
            ↺ Reset
          </button>
        </div>
        {method !== 0 && <p className="blurb">{explanations[method]}</p>}
        <details className="tune">
          <summary>Adjust weights · {weights.map((w,i) => dimensions[i] + " " + w + "%").join(" · ")}</summary>
        <div className="sliders">
          {dimensions.map((l, i) => (
            <label key={l}>
              <span>
                <i style={{ background: colors[i] }} />
                {l}
                <b>
                  {weights[i]}%
                  {method === 2 && <small> → {format(ew[i])}%</small>}
                </b>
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
      </details>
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
          {visible.map((p) => {
            const position = place(ranked, p.total);
            const delta = place(baseline, baseline.find(x => x.name === p.name)!.total) - position;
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
                <span className="num">{position}</span>
                <span className="identity">
                  <strong>@{p.name}</strong>
                  <small className="example">
                    {example(
                      p.picks,
                      p.scores.map((v, j) => share(v, j, p.total)),
                    )}
                  </small>
                  <span className="bar">
                    {p.scores.map((v, j) => (
                      <span
                        key={j}
                        style={{
                          background: colors[j],
                          width: share(v, j, p.total) + "%",
                        }}
                      />
                    ))}
                  </span>
                </span>
                <span
                  className="freq"
                  title="Share of 8,727 settings in the top five. This measures sensitivity, not accuracy."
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
            {cutoff.length > 1 && gap < 1e-9 && "Shared ranks shown. "}
            Frequencies use five slots per scenario, breaking ties alphabetically.
          </small>
        </section>
        <section className="panel detail">
          <div className="line">
            <h2>
              #{place(ranked, active.total)} @{active.name}
            </h2>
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
            <strong>{evidence.length} examples ↓ · </strong>
            {method === 3 ? (
              <>
                {dimensions[focus]} · {format(points[focus])} points allocated
                by fourth-power share
              </>
            ) : (
              <>
                {dimensions[focus]} · {format(active.scores[focus])} ×{" "}
                {format(ew[focus])}% = {format(points[focus])} weighted points
              </>
            )}
          </div>
          <div
            className="list"
            key={active.name + focus + size + method}
            tabIndex={0}
            aria-label="Scored evidence"
          >
            {evidence.map(({item, index: i}) => (
              <Evidence
                method={method}
                key={item.id}
                item={item}
                index={i}
                size={size}
              />
            ))}
            {!active.picks[focus].length && (
              <p>No qualifying evidence in this dimension.</p>
            )}
          </div>
        </section>
      </div>
      <footer>
        Stability across {format(d.trials)} settings measures sensitivity to assumptions.
        GitHub evidence alone cannot establish business outcomes or individual performance.
      </footer>
      <dialog aria-label="Compare models" ref={compare} className="matrix">
        <div className="line">
          <h2>Compare models</h2>
          <button className="method" onClick={() => compare.current?.close()}>
            Close ×
          </button>
        </div>
        <p>
          Same evidence, {size} slots per dimension. Weights are{" "}
          {weights.join(" / ")}%. Select a cell to inspect the contributor under
          that model.
        </p>
        <div className="tools">
          <input
            type="search"
            placeholder="Find any contributor"
            aria-label="Find contributor"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Comparison metric"
            value={view}
            onChange={(e) => display(e.target.value)}
          >
            {["Rank", "Score", "Top-five frequency"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="matrixScroll" key={query}>
          <table>
            <thead>
              <tr>
                <th>Contributor</th>
                {methods.map((m, i) => (
                  <th key={m} className={i === method ? "current" : ""}>
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, positions }) => (
                <tr key={p.name}>
                  <td>@{p.name}</td>
                  {positions.map((pos, m) => (
                    <td key={m} className={pos < 5 ? "current" : ""}>
                      <button
                        aria-label={
                          methods[m] +
                          " for @" +
                          p.name +
                          ", position " +
                          (pos + 1)
                        }
                        title={methods[m] + " · @" + p.name}
                        onClick={() => activate(m, p.name)}
                      >
                        {view === "Rank"
                          ? (Math.abs(
                              all[m][pos - 1]?.total - all[m][pos].total,
                            ) < 1e-9 ||
                            Math.abs(
                              all[m][pos + 1]?.total - all[m][pos].total,
                            ) < 1e-9
                              ? "="
                              : "") +
                            "#" +
                            (pos + 1)
                          : view === "Score"
                            ? all[m][pos].total.toFixed(2)
                            : pct(p.studies[m].top, d.trials)}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p>No matching handle.</p>}
        </div>
        <small>
          Green marks the current top five in each column. Sorted by{" "}
          {methods[method]}. An = marks tied scores, ordered alphabetically.
          Compare ranks across models because score scales differ. Frequencies
          use the full grid of 8,727 scenarios per model.
        </small>
        <details>
          <summary>What changes between models?</summary>
          {methods.map((m, i) => (
            <p key={m}>
              <b>{m}.</b> {explanations[i]}
            </p>
          ))}
        </details>
      </dialog>
      <dialog ref={analysis} aria-label="Rank stability">
        <div className="line">
          <h2>Rank stability · {methods[method]}</h2>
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
          <button
            className="compare"
            onClick={() => {
              search("");
              display("Rank");
              compare.current?.showModal();
            }}
          >
            Compare models ↗
          </button>
          <button className="method" onClick={() => modal.current?.close()}>
            Close ×
          </button>
        </div>
        <p>
          Impact here means removing product barriers, reducing operational
          risk, improving shared tools and helping peers. Each score is a proxy
          based on evidence in merged pull requests.
        </p>
        <h3>Reading the executive summary</h3>
        <p>
          The summary uses the current weights and example limit. The five
          numbered cells show positions in Evidence, Outcomes, No reviews,
          Specialist and Conservative, in that order. Select a number to open
          that model and contributor. The main list shows shared ranks for up to eight people. Model comparisons use five positions after alphabetical tie breaks. The frequency next to each score
          instead tests the full set of 8,727 settings for that model.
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
        <h3>Models</h3>
        {methods.map((m, i) => (
          <p key={m}>
            <b>{m}.</b> {explanations[i]}
          </p>
        ))}
        <h3>Evidence rules</h3>
        <p>
          Rules read titles, PR descriptions and issue links. Each authored PR
          gets at most one dimension. The labels below summarize the rules. Open
          a score tab and follow its links to audit the examples. Patch checks indicate that code or tests were inspected. Tests were not run. Reported measurements and rollout settings apply only to the stated environment. Public accounts may include external contributors.
        </p>
        <p>
          <b>Product.</b> Feature → user context → documented barrier → specific
          workflow with a closing issue or an explicit “can now” statement.
          Presentation changes have a low ceiling.
        </p>
        <p>
          <b>Reliability.</b> Fix → documented problem → specific failure or
          measured bottleneck → high-risk scenario or performance comparison.
          Titles indicating error guidance or failure diagnosis receive at most 2/4 even when the description mentions an outage. Keyword matching can still misclassify risk.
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
          or cited commit, 3 when a reply signals action and a term in the
          comment also appears in added lines of the reviewed file, 4 when risk
          language and overlapping test edits also appear. Decisions to keep
          existing behavior receive at most 1 when detected. Documentation and
          style score at most 2. {format(d.verified)} of {format(d.qualified)}{" "}
          eligible threads had matching file evidence. We removed {d.automated}{" "}
          explicitly automated openers. {format(d.counts.aligned)} discussions
          met the stricter level 3 or 4 criteria.
        </p>
        <h3>How strong is the evidence?</h3>
        <p>
          High means a specific change was checked in the merged patch or a
          review was matched to a later commit on the same file. Medium means a
          described change, reported measurement or author acknowledgment. Low
          indicates limited context. Confidence describes evidence for the
          change, not its reach. Manual confidence labels add no points.
          Default-off changes are capped at 3, except for a checked deployment
          with measured results (#131568). Undisclosed means no precise
          attribution marker was found.
        </p>
        <p>
          Test edits may relate to other changes in the commit. We did not
          execute PostHog’s tests. GitHub cannot prove causation, and reviewers
          whose teammates omit commit references may receive less credit.
        </p>
        <h3>Attribution</h3>
        <p>
          Excluded {format(d.counts.Autonomous)} PRs marked fully autonomous
          from authorship, including overlaps with other filters. Human-directed
          AI work remains eligible. {d.counts.assistedReviews} review openers
          disclosed assistance. Undisclosed authorship can include AI.{" "}
          {d.counts.tooling} candidate review automation changes were classified
          as leverage, separately from bot output.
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
fetch("./data.json?v=9bdac16")
  .then((r) => r.json())
  .then((data) => root.render(<App data={data} />))
  .catch(() =>
    root.render(<p>Snapshot unavailable. Please reload this page.</p>),
  );
