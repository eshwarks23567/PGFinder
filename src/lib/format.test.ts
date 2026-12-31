import { expect, test } from "vitest";
import { fromRent, groupByCluster, ratingText, rupees, shortRupees, verifiedText, initials, mapsSearch } from "./format";

const now = new Date("2026-12-21T12:00:00Z");
test("verified text", () => {
  expect(verifiedText(null, now)).toBe("Not verified yet");
  expect(verifiedText(new Date("2026-12-21T01:00:00Z"), now)).toBe("Verified today");
  expect(verifiedText(new Date("2026-12-20T11:00:00Z"), now)).toBe("Verified 1 day ago");
  expect(verifiedText(new Date("2026-12-09T12:00:00Z"), now)).toBe("Verified 12 days ago");
});
test("rating text", () => {
  expect(ratingText({ kind: "verified", value: 4.333 }, 2, null)).toBe("4.3★ from 2 verified residents");
  expect(ratingText({ kind: "verified", value: 5 }, 1, null)).toBe("5.0★ from 1 verified resident");
  expect(ratingText({ kind: "google", value: 4.1 }, 0, 87)).toBe("Google rating 4.1★ (87)");
  expect(ratingText({ kind: "none", value: null }, 0, null)).toBe("No reviews yet");
});
test("rupees", () => expect(rupees(8500)).toBe("₹8,500"));
test("short rupees for map pins", () => {
  expect(shortRupees(8500)).toBe("₹8.5k");
  expect(shortRupees(12000)).toBe("₹12k");
  expect(shortRupees(7250)).toBe("₹7.3k");
});

test("groups parks by area in first-seen order", () => {
  const g = groupByCluster([{ cluster: "B", n: 1 }, { cluster: "A", n: 2 }, { cluster: "B", n: 3 }]);
  expect(g).toEqual([["B", [{ cluster: "B", n: 1 }, { cluster: "B", n: 3 }]], ["A", [{ cluster: "A", n: 2 }]]]);
});

test("initials take the first letters of the first two words", () => {
  expect(initials("Sample PG 1")).toBe("SP");
  expect(initials("  sunrise  ")).toBe("S");
  expect(initials("")).toBe("PG");
});

test("from-rent prices from free beds, and from any room only when all are full", () => {
  expect(fromRent([{ rent: 8500, vacancies: 0 }, { rent: 10500, vacancies: 2 }])).toBe(10500);
  expect(fromRent([{ rent: 8500, vacancies: 0 }, { rent: 9000, vacancies: 0 }])).toBe(8500);
  expect(fromRent([])).toBeNull();
});

test("a Google Maps search link for a PG or a park, with the words joined and encoded", () => {
  expect(mapsSearch("Sri Sai PG for Ladies", "HSR Layout")).toBe(
    "https://www.google.com/maps/search/?api=1&query=Sri%20Sai%20PG%20for%20Ladies%2C%20HSR%20Layout%2C%20Bengaluru");
  expect(mapsSearch("Zolo & Co", "")).toBe("https://www.google.com/maps/search/?api=1&query=Zolo%20%26%20Co%2C%20Bengaluru");
});
