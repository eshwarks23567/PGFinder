import { expect, test } from "vitest";
import { budgetScore, commuteScore, freshness, rankPgs, type Candidate } from "./rank";

const now = new Date("2026-12-30T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const c = (o: Partial<Candidate> & { id: number }): Candidate => ({
  rent: 8000, amMinutes: 30, pmMinutes: 30, verifiedAvg: null, reviewCount: 0, onlineRating: null, onlineCount: null,
  foodAvg: null, safetyAvg: null, verifiedAt: now, full: false, ...o,
});
const ids = <T extends { id: number }>(rows: T[]) => rows.map((r) => r.id);

test("commute curve: short trips barely matter, long ones fall off, the worse trip counts", () => {
  expect(commuteScore(10, 10)).toBe(1);
  expect(commuteScore(15, null)).toBe(1);
  expect(commuteScore(45, 45)).toBeCloseTo(0.6, 4);
  expect(commuteScore(90, 90)).toBe(0);
  expect(commuteScore(120, 20)).toBe(0);
  expect(commuteScore(10, 50)).toBeCloseTo(0.6 - 0.6 * (5 / 45), 4);
  expect(commuteScore(null, null)).toBe(0.5);
});

test("budget: under a set budget scores at least 0.8; without one, compared with the area median", () => {
  expect(budgetScore(10000, 10000)).toBeCloseTo(0.8, 4);
  expect(budgetScore(5000, 10000)).toBeCloseTo(0.9, 4);
  expect(budgetScore(9000, undefined, 9000)).toBeCloseTo(0.5, 4);
  expect(budgetScore(6000, undefined, 9000)).toBeCloseTo(1, 4);
  expect(budgetScore(12000, undefined, 9000)).toBeCloseTo(0, 4);
  expect(budgetScore(8000)).toBe(0.5); // no budget and no median: neutral
});

test("freshness: full score for 30 days, then down to 0.85 at 90 days or never verified", () => {
  expect(freshness(daysAgo(10), now)).toBe(1);
  expect(freshness(daysAgo(60), now)).toBeCloseTo(0.925, 4);
  expect(freshness(daysAgo(200), now)).toBeCloseTo(0.85, 4);
  expect(freshness(null, now)).toBeCloseTo(0.85, 4);
});

test("a rating backed by many reviews beats a single perfect review", () => {
  const one = c({ id: 1, verifiedAvg: 5, reviewCount: 1 });
  const many = c({ id: 2, onlineRating: 4.4, onlineCount: 129 });
  expect(ids(rankPgs([one, many], { now }))).toEqual([2, 1]);
  const great = c({ id: 3, onlineRating: 4.9, onlineCount: 3 }); // a well-rated list must not lift the single review
  expect(ids(rankPgs([one, many, great], { now })).indexOf(2)).toBeLessThan(ids(rankPgs([one, many, great], { now })).indexOf(1));
});

test("the commute priority puts the shortest trip first, even when every trip is short", () => {
  const near = c({ id: 1, amMinutes: 1, pmMinutes: 1, onlineRating: 3.6, onlineCount: 30 });
  const close = c({ id: 2, amMinutes: 14, pmMinutes: 14, onlineRating: 4.6, onlineCount: 60 });
  expect(ids(rankPgs([close, near], { now, priority: "commute" }))).toEqual([1, 2]);
});

test("the price priority puts the cheapest first under a budget, even when it was checked a while ago", () => {
  const cheap = c({ id: 1, rent: 5500, verifiedAt: daysAgo(69) });
  const atBudget = c({ id: 2, rent: 9000 });
  expect(ids(rankPgs([atBudget, cheap], { now, maxRent: 9000, priority: "price" }))).toEqual([1, 2]);
});

test("the card still shows the resident average, or Google when there is none", () => {
  const [a, b] = rankPgs([c({ id: 1, verifiedAvg: 4, reviewCount: 2, onlineRating: 3, onlineCount: 50 }), c({ id: 2, onlineRating: 3.9, onlineCount: 9 })], { now });
  expect([a, b].find((r) => r.id === 1)!.ratingLabel).toEqual({ kind: "verified", value: 4 });
  expect([a, b].find((r) => r.id === 2)!.ratingLabel).toEqual({ kind: "google", value: 3.9 });
});

test("priorities re-weigh: price favours the cheap far PG, commute the dear near one", () => {
  const cheapFar = c({ id: 1, rent: 6000, amMinutes: 60, pmMinutes: 60 });
  const dearNear = c({ id: 2, rent: 12000, amMinutes: 10, pmMinutes: 10 });
  const o = { medianRent: 9000, now };
  expect(ids(rankPgs([cheapFar, dearNear], { ...o, priority: "price" }))[0]).toBe(1);
  expect(ids(rankPgs([cheapFar, dearNear], { ...o, priority: "commute" }))[0]).toBe(2);
});

test("food and safety priorities use residents' category scores", () => {
  const goodFood = c({ id: 1, foodAvg: 4.8, safetyAvg: 3, reviewCount: 4, verifiedAvg: 3.9, amMinutes: 35, pmMinutes: 35 });
  const safe = c({ id: 2, foodAvg: 3, safetyAvg: 4.8, reviewCount: 4, verifiedAvg: 3.9 });
  expect(ids(rankPgs([goodFood, safe], { priority: "food", now }))[0]).toBe(1);
  expect(ids(rankPgs([goodFood, safe], { priority: "safety", now }))[0]).toBe(2);
});

test("stale listings lose a little", () => {
  expect(ids(rankPgs([c({ id: 1, verifiedAt: daysAgo(120) }), c({ id: 2 })], { now }))).toEqual([2, 1]);
});

test("full PGs sort after every PG with space, even with a better score", () => {
  const out = rankPgs([c({ id: 1, full: true, amMinutes: 5, pmMinutes: 5, rent: 5000 }), c({ id: 2, amMinutes: 80, pmMinutes: 80 })], { now });
  expect(ids(out)).toEqual([2, 1]);
});

test("tags name what each PG is best at, ties included, at most two, none for a single result", () => {
  const out = rankPgs([
    c({ id: 1, amMinutes: 10, pmMinutes: 10, rent: 9000 }),
    c({ id: 2, amMinutes: 10, pmMinutes: 10, rent: 9500 }),
    c({ id: 3, amMinutes: 40, pmMinutes: 40, rent: 6000, verifiedAvg: 4.9, reviewCount: 3, foodAvg: 4.9, safetyAvg: 4.9 }),
    c({ id: 4, amMinutes: 50, pmMinutes: 50, verifiedAvg: 5, reviewCount: 1 }),
  ], { now });
  const tags = (id: number) => out.find((r) => r.id === id)!.tags;
  expect(tags(1)).toEqual(["Shortest commute"]);
  expect(tags(2)).toEqual(["Shortest commute"]);
  expect(tags(3)).toEqual(["Lowest rent", "Top rated by residents"]); // also best food and safest, but two at most
  expect(tags(4)).toEqual([]); // one review isn't enough for a resident tag
  expect(rankPgs([c({ id: 1 })], { now })[0].tags).toEqual([]);
});

test("living near a place ranks the closest first and tags it", () => {
  const near = c({ id: 1, distanceKm: 0.5, rent: 9000, onlineRating: 3.5, onlineCount: 20 });
  const far = c({ id: 2, distanceKm: 6, rent: 7000, onlineRating: 4.6, onlineCount: 60 });
  const ranked = rankPgs([far, near], { now, near: true });
  expect(ids(ranked)).toEqual([1, 2]);
  expect(ranked[0].tags).toContain("Closest");
  expect(ranked.flatMap((r) => r.tags)).not.toContain("Shortest commute");
});
