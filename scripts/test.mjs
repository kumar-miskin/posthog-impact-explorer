import assert from "node:assert/strict";
import { adjust, defaults, rank } from "../src/model.ts";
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
      items.reduce((a, x, i) => a + (x.level * [30, 25, 20, 15, 10][i]) / 4, 0),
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
