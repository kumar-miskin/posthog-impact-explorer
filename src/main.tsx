import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  adjust,
  colors,
  defaults,
  dimensions,
  rank,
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
const slots = [30, 25, 20, 15, 10];
function Evidence({ item, index }: { item: Item; index: number }) {
  return (
    <a
      className="item"
      href={item.link || base + "/pull/" + item.id}
      target="_blank"
      rel="noreferrer"
    >
      <span className="meta">
        #{item.id} · {stamp(item.date)}
        <b>
          Level {item.level} × {slots[index]} ÷ 4 ={" "}
          {format((item.level * slots[index]) / 4)} pts
        </b>
      </span>
      <strong>{item.title} ↗</strong>
      <small>{item.reason}</small>
    </a>
  );
}
function App({ data: d }: { data: Snapshot }) {
  const [weights, set] = useState(defaults),
    [selected, select] = useState(""),
    [dim, show] = useState(-1);
  const drag = useRef<number[] | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const ranked = rank(d.people, weights),
    top = ranked.slice(0, 5),
    baseline = rank(d.people, defaults);
  const active = top.find((p) => p.name === selected) || top[0];
  const points = active.scores.map((v, i) => (v * weights[i]) / 100);
  const focus = dim < 0 ? points.indexOf(Math.max(...points)) : dim;
  const stable = presets
    .map((w) => rank(d.people, w).slice(0, 5))
    .filter((group) => group.some((p) => p.name === active.name)).length;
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
          <button className="reset" onClick={() => choose(defaults)}>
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
            Select a row, then a dimension to see the PRs behind each score.
          </small>
        </section>
        <section className="panel detail">
          <div className="line">
            <h2>@{active.name}</h2>
            <small className="stable">Top five in {stable}/4 presets</small>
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
            key={active.name + focus}
            tabIndex={0}
            aria-label="Scored evidence"
          >
            {active.picks[focus].map((item, i) => (
              <Evidence key={item.id} item={item} index={i} />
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
          Take the best five, breaking equal levels by higher PR number.
          Multiply their levels (1–4) by 30, 25, 20, 15 and 10 respectively,
          then divide by four. Empty positions earn zero. A level 4 first pick
          contributes 30 points.
        </p>
        <p>
          Authored work is grouped by normalized PR scope and 30-day period.
          Warehouse scopes are combined. Review work is grouped by PR author.
          This limits repeated credit but can miss specialist work or split one
          project across scopes.
        </p>
        <p>
          Multiply each dimension by its slider percentage and sum. Changing a
          slider redistributes the remaining weight proportionally, with
          rounding to whole percentages. Rank uses unrounded scores, then
          alphabetical handles. Arrows compare rank with the balanced preset.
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
          friction → quantified comparison. Tooling takes priority over other
          categories.
        </p>
        <p>
          <b>Collaboration.</b> A resolved inline thread opened on someone
          else’s PR before merge, at least 65 characters, excluding common
          nitpick prefixes. Level 2 for context, 3 for risk or action language,
          4 for both. Resolution does not prove adoption.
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
