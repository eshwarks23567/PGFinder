import { expect, test } from "vitest";
import { postReview, stepComplete } from "./reviewSteps";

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

test("sending a review reports a dropped connection, a server error, or success", async () => {
  const fd = new FormData();
  const offline = (() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch;
  expect(await postReview(1, fd, offline)).toBe("Couldn't reach PG Finder. Check your connection and try again.");
  const rejected = (async () => new Response(JSON.stringify({ error: "Write at least 20 characters." }), { status: 400 })) as typeof fetch;
  expect(await postReview(1, fd, rejected)).toBe("Write at least 20 characters.");
  const broken = (async () => new Response("oops", { status: 500 })) as typeof fetch;
  expect(await postReview(1, fd, broken)).toBe("Your review couldn't be sent. Try again.");
  const ok = (async () => new Response("{}", { status: 201 })) as typeof fetch;
  expect(await postReview(1, fd, ok)).toBeNull();
});
