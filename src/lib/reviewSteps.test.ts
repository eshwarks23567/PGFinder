import { expect, test } from "vitest";
import { stepComplete } from "./reviewSteps";

const blank = { food: 0, cleanliness: 0, safety: 0, depositReturned: "" as const, text: "", consent: false, proof: false };

test("each step is complete only when its own answers are in", () => {
  expect(stepComplete(1, blank)).toBe(false);
  expect(stepComplete(1, { ...blank, food: 4, cleanliness: 3, safety: 5 })).toBe(true);
  expect(stepComplete(2, blank)).toBe(true); // "still living here" is a valid answer
  expect(stepComplete(3, { ...blank, text: "too short" })).toBe(false);
  expect(stepComplete(3, { ...blank, text: "x".repeat(20) })).toBe(true);
  expect(stepComplete(3, { ...blank, text: ` ${"x".repeat(19)} ` })).toBe(false);
  expect(stepComplete(4, { ...blank, proof: true })).toBe(false);
  expect(stepComplete(4, { ...blank, proof: true, consent: true })).toBe(true);
});
