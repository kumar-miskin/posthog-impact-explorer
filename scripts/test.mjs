import assert from "node:assert/strict";
import { adjust, defaults, rank, portfolio } from "../src/model.ts";
import fs from "node:fs";
let w = defaults;
const data = JSON.parse(fs.readFileSync("public/data.json"));
for (let k = 0; k < 10000; k++) {
  const i = k % 4,
    v = (k * 73) % 101;
  w = adjust(w, i, v);
  assert.equal(w[i], v);
  assert.equal(
    w.reduce((a, b) => a + b),
    100,
  );
  assert(w.every((x) => Number.isInteger(x) && x >= 0 && x <= 100));
}
for (const p of data.people) {
  p.picks.forEach((items, j) => {
    assert.equal(items.length, new Set(items.map((i) => i.group)).size);
    assert.equal(
      p.scores[j],
      items
        .slice(0, 5)
        .reduce((a, x, i) => a + (x.level * [30, 25, 20, 15, 10][i]) / 4, 0),
    );
  });
}
for (const mix of [
  defaults,
  ...defaults.map((_, i) => adjust(defaults, i, 100)),
]) {
  console.log(
    mix,
    rank(data.people, mix)
      .slice(0, 5)
      .map((p) => [p.name, p.total]),
  );
}

assert.equal(data.trials, 8727);
for (const [index, size] of [3, 5, 7].entries()) {
  const sorted = rank(
    data.people.map((p) => portfolio(p, size)),
    defaults,
  );
  sorted.forEach((p, i) => {
    assert.equal(i + 1, p.robust.balanced[index], p.name);
    assert(p.scores.every((x) => x >= 0 && x <= 100));
    for (const dim of p.picks) {
      const ids = dim.filter((e) => e.project).map((e) => e.project);
      assert.equal(ids.length, new Set(ids).size);
      for (const e of dim)
        if (e.link && e.level >= 3) assert(e.commit && e.reply);
    }
  });
}
for (let m = 0; m < 5; m++) {
  for (const [j, size] of [3, 5, 7].entries()) {
    const pp = data.people.map((p) => portfolio(p, size, m));
    rank(pp, defaults, m).forEach((p, i) =>
      assert.equal(p.studies[m].balanced[j], i + 1),
    );
    assert.equal(
      pp.reduce((s, p) => s + p.robust.top, 0),
      43635,
    );
    for (const mix of [[0, 0, 0, 100], [100, 0, 0, 0], defaults]) {
      for (const p of rank(pp, mix, m))
        assert(p.total >= 0 && p.total <= 100.00001);
    }
  }
}
const paul = data.people.find((p) => p.name === "pauldambra");
assert.equal(
  paul.picks[1].find((x) => x.id === 131568).reach,
  "Self-hosted enabled",
);
assert(
  data.people.every((p) =>
    p.picks.flat().every((e) => e.origin !== "Autonomous"),
  ),
);
import { brief } from "../src/model.ts";
for (const size of [3, 5, 7]) {
  for (const weights of [
    defaults,
    [100, 0, 0, 0],
    [0, 100, 0, 0],
    [0, 0, 100, 0],
    [0, 0, 0, 100],
    [15, 15, 35, 35],
    [65, 15, 10, 10],
    [15, 65, 10, 10],
  ]) {
    const models = Array.from({ length: 5 }, (_, m) =>
      rank(
        data.people.map((p) => portfolio(p, size, m)),
        weights,
        m,
      ),
    );
    for (const [m, group] of models.entries()) {
      const b = brief(models, m);
      assert.equal(b.leader.name, group[0].name);
      assert.equal(b.gap, group[4].total - group[5].total);
      assert.equal(
        b.unanimous.length,
        group
          .slice(0, 5)
          .filter((p) =>
            models.every((g) => g.slice(0, 5).some((q) => q.name === p.name)),
          ).length,
      );
      assert.equal(
        b.wins,
        models.filter(
          (g) => g[0].name === b.leader.name && g[0].total - g[1].total > 1e-9,
        ).length,
      );
      if (m === 0 && size === 5 && weights === defaults) {
        assert.deepEqual(
          b.unanimous.map((p) => p.name),
          ["haacked", "Gilbert09", "rafaeelaudibert"],
        );
        assert.deepEqual(
          b.cutoff.map((p) => p.name),
          ["dmarchuk", "Piccirello"],
        );
        assert.equal(b.wins, 3);
      }
    }
  }
}
