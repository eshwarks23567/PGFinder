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
test("an empty value clears the key", () => {
  expect(toggleParam({ sort: "rent", gender: "male" }, "sort", "")).toBe("?gender=male");
  expect(toggleParam({ view: "map", gender: "male" }, "view", "")).toBe("?gender=male");
  expect(toggleParam({ gender: "male" }, "view", "map")).toBe("?gender=male&view=map");
});
