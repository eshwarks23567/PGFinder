import { expect, test } from "vitest";
import { backToList, toggleParam } from "./chips";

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
test("drops empty values", () => {
  expect(toggleParam({ sharing: "", gender: undefined }, "sort", "commute")).toBe("?sort=commute");
});
test("filtering on the map stays on the map", () => {
  expect(toggleParam({ view: "map", gender: "male" }, "gender", "female")).toBe("?view=map&gender=female");
});
test("an empty value clears the key", () => {
  expect(toggleParam({ sort: "rent", gender: "male" }, "sort", "")).toBe("?gender=male");
  expect(toggleParam({ view: "map", gender: "male" }, "view", "")).toBe("?gender=male");
  expect(toggleParam({ gender: "male" }, "view", "map")).toBe("?gender=male&view=map");
});
test("back to the list keeps its filters and sort, nothing else", () => {
  expect(backToList("1", "gender=female&sort=rent")).toBe("/park/1?gender=female&sort=rent");
  expect(backToList("1", "view=map&evil=1&max_rent=8000")).toBe("/park/1?max_rent=8000");
  expect(backToList("1", null)).toBe("/park/1");
  expect(backToList("abc", "gender=male")).toBeNull();
  expect(backToList(null, null)).toBeNull();
});

test("back to the list keeps the priority and drops the card position", () => {
  expect(backToList("1", "priority=food&gender=female&pos=3")).toBe("/park/1?gender=female&priority=food");
  expect(backToList("1", "sort=rent")).toBe("/park/1?sort=rent"); // old links still map sort to a priority
});
