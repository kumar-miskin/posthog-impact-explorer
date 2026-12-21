export const dimensions = [
  "Product",
  "Reliability",
  "Leverage",
  "Collaboration",
];
export const colors = ["#127865", "#4165ac", "#a35c0b", "#8656ac"];
export const defaults = [35, 30, 20, 15];
export type Item = {
  id: number;
  title: string;
  date: string;
  level: number;
  reason: string;
  group: string;
  link?: string;
  signal: string;
  origin: string;
  reach?: string;
  confidence: string;
  audit?: string;
  commit?: string;
  reply?: string;
  issue?: string;
  project?: number;
};
export type Person = {
  name: string;
  scores: number[];
  picks: Item[][];
  robust: {
    top: number;
    wins: number;
    range: number[];
    sizes: number[];
    balanced: number[];
  };
  studies: Person["robust"][];
  summary?: string;
  refs?: number[];
};
export type Snapshot = {
  people: Person[];
  trials: number;
  counts: Record<string, number>;
  verified: number;
  qualified: number;
  automated: number;
  last: string;
  start: string;
  end: string;
  count: number;
  authors: number;
  excluded: number;
  threads: number;
};
export function adjust(weights: number[], idx: number, value: number) {
  const rest = 100 - weights[idx];
  const exact = weights.map((w, i) =>
    i === idx ? value : (100 - value) * (rest ? w / rest : 1 / 3),
  );
  const result = exact.map(Math.floor);
  const order = exact
    .map((v, i) => ({ i, f: v - result[i] }))
    .filter((x) => x.i !== idx)
    .sort((a, b) => b.f - a.f);
  const deficit = 100 - result.reduce((a, b) => a + b);
  for (let k = 0; k < deficit; k++) result[order[k].i]++;
  return result;
}
export const methods = [
  "Evidence",
  "Outcomes",
  "No reviews",
  "Specialist",
  "Conservative",
];
export const explanations = [
  "Use the four dimension scores and your chosen weights.",
  "Keep full credit for reported numeric comparisons and matching review patches. Give 85% for a closing issue or reported check and 65% otherwise. Opt-in changes get at most 65%. These are proxies for outcomes.",
  "Remove review credit for everyone and redistribute its weight over authored work. If review weight is 100%, split the remaining dimensions equally. This tests reliance on incomplete review records.",
  "Use a weighted fourth-power mean to reward exceptional strength in one area. Each dimension contributes its score to the fourth power times its weight. Take the fourth root of the sum.",
  "Give 100% to specific review matches, 80% to documented work and 50% to weak evidence. Opt-in work gets at most 60%. Uses the same automated rules for everyone, independent of manual spot checks.",
];
export function factor(e: Item, m: number) {
  if (m === 1)
    return e.reach === "Opt-in"
      ? 0.65
      : [
            "Reported comparison",
            "Self-hosted benchmark",
            "Matching patch",
          ].includes(e.signal)
        ? 1
        : ["Closing issue", "Reported check"].includes(e.signal)
          ? 0.85
          : 0.65;
  if (m === 4)
    return e.reach === "Opt-in"
      ? 0.6
      : e.signal === "Matching patch"
        ? 1
        : e.level === 1
          ? 0.5
          : 0.8;
  return 1;
}
export function effective(w: number[], m: number) {
  if (m !== 2) return w;
  return w.map((v, i) =>
    i === 3 ? 0 : w[3] === 100 ? 100 / 3 : (100 * v) / (100 - w[3]),
  );
}
export function combined(scores: number[], weights: number[], m: number) {
  const degree = m === 3 ? 4 : 1;
  let v = 0;
  for (let i = 0; i < 4; i++) v += (scores[i] ** degree * weights[i]) / 100;
  return v ** (1 / degree);
}
export function rank(people: Person[], weights: number[], m = 0) {
  const w = effective(weights, m);
  return people
    .map((p) => ({ ...p, total: combined(p.scores, w, m) }))
    .sort(
      (a, b) =>
        Math.round((b.total - a.total) * 1e10) ||
        a.name.localeCompare(b.name, "en"),
    );
}
export const slots = [30, 25, 20, 15, 10, 7, 5];
export const capacity = (size: number) =>
  slots.slice(0, size).reduce((s, x) => s + x, 0);
export function portfolio(person: Person, size: number, m = 0) {
  const picks = person.picks.map((items) => items.slice(0, size));
  return {
    ...person,
    picks,
    robust: person.studies?.[m] || person.robust,
    scores: picks.map(
      (items) =>
        (items.reduce(
          (s, item, i) => s + item.level * factor(item, m) * slots[i],
          0,
        ) *
          25) /
        capacity(size),
    ),
  };
}

type Standing = { name: string; total: number };
export function brief(groups: Standing[][], model: number) {
  const group = groups[model],
    leader = group[0],
    fifth = group[4];
  const equal = (x: number, y: number) => Math.abs(x - y) < 1e-9;
  const first = group.filter((p) => equal(p.total, leader.total));
  const cutoff = group.filter((p) => equal(p.total, fifth.total));
  const leaders = groups
    .filter((g) => !equal(g[0].total, g[1].total))
    .map((g) => g[0].name);
  const wins = leaders.filter((name) => name === leader.name).length;
  const rest = leaders.filter((name) => name !== leader.name);
  const unanimous = group
    .slice(0, 5)
    .map((p) => ({
      name: p.name,
      places: groups.map((g) => g.findIndex((x) => x.name === p.name) + 1),
    }))
    .filter((p) => p.places.every((k) => k >= 1 && k <= 5));
  return {
    leader,
    first,
    cutoff,
    unanimous,
    wins,
    shared: groups.length - leaders.length,
    other: rest.length && new Set(rest).size === 1 ? rest[0] : null,
    gap: fifth.total - group[5].total,
  };
}
