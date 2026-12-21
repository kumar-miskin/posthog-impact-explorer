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
const scores = people.map((p) =>
  sizes.map((k) =>
    p.picks.map((items) =>
      items.slice(0, k).reduce((s, e, i) => s + e.level * slots[i], 0),
    ),
  ),
);
const mix = (arr, w) => arr.reduce((s, x, i) => s + x * w[i], 0);
const order = (w, s) =>
  people.map((_, i) => [i, mix(scores[i][s], w)]).sort((a, b) => b[1] - a[1]);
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
    const sorted = order(w, s);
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
  people[i].robust = {
    top: r.top,
    wins: r.wins,
    range: [q(0.1), q(0.5), q(0.9)],
    sizes: r.bySize,
    balanced: r.balanced,
  };
});
console.log(weights.length, trials);
for (const [i] of order([35, 30, 20, 15], 1).slice(0, 9))
  console.log(people[i].name, JSON.stringify(people[i].robust));
fs.writeFileSync(path, JSON.stringify(data));
