import { methods, combined, effective, portfolio } from "../src/model.ts";
import fs from "node:fs";
import assert from "node:assert/strict";
const path = "public/data.json";
const data = JSON.parse(fs.readFileSync(path));
const weights = [];
for (let a = 4; a <= 26; a++)
  for (let b = 4; b <= 26; b++)
    for (let c = 4; c <= 26; c++) {
      const d = 40 - a - b - c;
      if (d >= 4 && d <= 26) weights.push([a, b, c, d]);
    }
const sizes = [3, 5, 7],
  slots = [30, 25, 20, 15, 10, 7, 5];
const people = data.people
  .slice()
  .sort((p, q) => p.name.localeCompare(q.name, "en"));
for (const p of people) p.studies = [];
for (let m = 0; m < methods.length; m++) {
  const scores = people.map((p) => sizes.map((k) => portfolio(p, k, m).scores));
  function order(w, s) {
    const ew = effective(w, m);
    return people
      .map((_, i) => [i, combined(scores[i][s], ew, m)])
      .sort((a, b) => Math.round((b[1] - a[1]) * 1e10));
  }
  const results = people.map(() => ({
    top: 0,
    wins: 0,
    ranks: [],
    bySize: [0, 0, 0],
    balanced: [],
  }));
  for (let s = 0; s < 3; s++) {
    order([35, 30, 20, 15], s).forEach(([idx], i) =>
      results[idx].balanced.push(i + 1),
    );
    for (const w of weights) {
      const sorted = order(
        w.map((x) => x * 2.5),
        s,
      );
      sorted.forEach(([idx], i) => {
        const r = results[idx];
        r.ranks.push(i + 1);
        if (i < 5) {
          r.top++;
          r.bySize[s]++;
        }
        if (i === 0) r.wins++;
      });
    }
  }
  const trials = weights.length * 3;
  assert.equal(
    results.reduce((s, r) => s + r.top, 0),
    trials * 5,
  );
  assert.equal(
    results.reduce((s, r) => s + r.wins, 0),
    trials,
  );
  data.trials = trials;
  results.forEach((r, i) => {
    r.ranks.sort((a, b) => a - b);
    const q = (t) => r.ranks[Math.floor(t * trials)];
    people[i].studies.push({
      top: r.top,
      wins: r.wins,
      range: [q(0.1), q(0.5), q(0.9)],
      sizes: r.bySize,
      balanced: r.balanced,
    });
    if (m === 0) people[i].robust = people[i].studies[0];
  });
  console.log(
    methods[m],
    order([35, 30, 20, 15], 1)
      .slice(0, 6)
      .map(([i, v]) => people[i].name + " " + v.toFixed(2))
      .join(", "),
  );
}
fs.writeFileSync(path, JSON.stringify(data));
