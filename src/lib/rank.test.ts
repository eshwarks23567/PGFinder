import { expect, test } from "vitest";
import { rankPgs, type Candidate } from "./rank";

const c = (o: Partial<Candidate> & { id: number }): Candidate => ({
  rent: 8000, amMinutes: 30, pmMinutes: 30, verifiedAvg: null, onlineRating: null, ...o,
});

test("score follows 0.4 commute + 0.3 budget + 0.3 rating", () => {
  const [r] = rankPgs([c({ id: 1, verifiedAvg: 5 })], 10000);
  expect(r.score).toBeCloseTo(0.4 * (2 / 3) + 0.3 * 0.2 + 0.3 * 1, 4);
  expect(r.ratingLabel).toEqual({ kind: "verified", value: 5 });
});

test("falls back to Google rating when there are no verified reviews", () => {
  const [r] = rankPgs([c({ id: 1, onlineRating: 4, amMinutes: 90, pmMinutes: 90, rent: 10000 })], 10000);
  expect(r.ratingLabel).toEqual({ kind: "google", value: 4 });
  expect(r.score).toBeCloseTo(0.3 * 0.75, 4);
});

test("neutral rating with neither", () => {
  const [r] = rankPgs([c({ id: 1, amMinutes: 90, pmMinutes: 90, rent: 10000 })], 10000);
  expect(r.ratingLabel).toEqual({ kind: "none", value: null });
  expect(r.score).toBeCloseTo(0.15, 4);
});

test("verified reviews win over Google rating", () => {
  const [r] = rankPgs([c({ id: 1, verifiedAvg: 2, onlineRating: 5 })], 10000);
  expect(r.ratingLabel.kind).toBe("verified");
});

test("without max rent, budget is min-max scaled with cheapest = 1", () => {
  const out = rankPgs([c({ id: 1, rent: 9000 }), c({ id: 2, rent: 6000 })]);
  const a = out.find((r) => r.id === 1)!, b = out.find((r) => r.id === 2)!;
  expect(b.score - a.score).toBeCloseTo(0.3, 4);
});

test("equal rents without max rent all get budget 1", () => {
  const [r] = rankPgs([c({ id: 1, amMinutes: 90, pmMinutes: 90 })]);
  expect(r.score).toBeCloseTo(0.3 + 0.15, 4);
});

test("commute over 90 minutes clamps to 0", () => {
  const [r] = rankPgs([c({ id: 1, amMinutes: 120, pmMinutes: 120, rent: 10000 })], 10000);
  expect(r.score).toBeCloseTo(0.15, 4);
});

test("missing commute counts as neutral 0.5", () => {
  const [r] = rankPgs([c({ id: 1, amMinutes: null, pmMinutes: null, rent: 10000 })], 10000);
  expect(r.score).toBeCloseTo(0.2 + 0.15, 4);
});

test("one known commute slot is used alone", () => {
  const [r] = rankPgs([c({ id: 1, amMinutes: 0, pmMinutes: null, rent: 10000 })], 10000);
  expect(r.score).toBeCloseTo(0.4 + 0.15, 4);
});

test("results are sorted by score, best first", () => {
  const out = rankPgs([c({ id: 1, amMinutes: 80 }), c({ id: 2, amMinutes: 10 })], 10000);
  expect(out.map((r) => r.id)).toEqual([2, 1]);
});
