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
  summary?: string;
  refs?: number[];
};
export type Snapshot = {
  people: Person[];
  trials: number;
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
export function rank(people: Person[], weights: number[]) {
  return people
    .map((p) => ({
      ...p,
      total: p.scores.reduce((s, v, i) => s + v * weights[i], 0) / 100,
    }))
    .sort(
      (a, b) =>
        Math.round((b.total - a.total) * 1e10) ||
        a.name.localeCompare(b.name, "en"),
    );
}

export const slots = [30, 25, 20, 15, 10, 7, 5];
export const capacity = (size: number) =>
  slots.slice(0, size).reduce((s, x) => s + x, 0);
export function portfolio(person: Person, size: number) {
  const picks = person.picks.map((items) => items.slice(0, size));
  return {
    ...person,
    picks,
    scores: picks.map(
      (items) =>
        (items.reduce((s, item, i) => s + item.level * slots[i], 0) * 25) /
        capacity(size),
    ),
  };
}
