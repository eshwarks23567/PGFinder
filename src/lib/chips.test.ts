import { expect, test } from "vitest";
import { backToNear, backToList, toggleParam } from "./chips";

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
  expect(backToList("1", "km=2&gender=male")).toBe("/park/1?gender=male&km=2"); // the distance chip survives the trip
  expect(backToList("abc", "gender=male")).toBeNull();
  expect(backToList(null, null)).toBeNull();
});

test("back to the list keeps the priority and drops the card position", () => {
  expect(backToList("1", "priority=food&gender=female&pos=3")).toBe("/park/1?gender=female&priority=food");
  expect(backToList("1", "sort=rent")).toBe("/park/1?sort=rent"); // old links still map sort to a priority
});

test("backToNear keeps only allowed keys and stays on /near", () => {
  expect(backToNear("q=HSR%20%26%20X&lat=12.9&lng=77.6&label=HSR&mode=live&evil=1&max_rent=9000"))
    .toBe("/near?q=HSR+%26+X&lat=12.9&lng=77.6&label=HSR&mode=live&max_rent=9000");
  expect(backToNear("q=%E0%B2%95%E0%B3%8B&lat=12.9&lng=77.6&label=%E0%B2%95%E0%B3%8B")).toBe("/near?q=%E0%B2%95%E0%B3%8B&lat=12.9&lng=77.6&label=%E0%B2%95%E0%B3%8B");
  expect(backToNear(null)).toBeNull();
  expect(backToNear("q=HSR&label=HSR")).toBeNull();
});
