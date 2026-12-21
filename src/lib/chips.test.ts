import { expect, test } from "vitest";
import { toggleParam } from "./chips";

test("sets a param and keeps the others", () => {
  expect(toggleParam({ gender: "female", sort: "rent" }, "max_rent", "8000")).toBe("?gender=female&sort=rent&max_rent=8000");
});
test("replaces a different value for the same key", () => {
  expect(toggleParam({ max_rent: "8000" }, "max_rent", "10000")).toBe("?max_rent=10000");
});
test("removes the param when it is already selected", () => {
  expect(toggleParam({ max_rent: "8000", gender: "male" }, "max_rent", "8000")).toBe("?gender=male");
  expect(toggleParam({ gender: "male" }, "gender", "male")).toBe("");
});
test("drops the map view and empty values", () => {
  expect(toggleParam({ view: "map", sharing: "", gender: undefined }, "sort", "commute")).toBe("?sort=commute");
});
