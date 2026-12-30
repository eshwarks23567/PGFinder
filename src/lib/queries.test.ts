import { beforeAll, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { techPark } from "@/db/schema";
import { filtersSchema, getPg, homePins, listParks, searchPgs } from "./queries";

let infosys: number, whitefield: number;
beforeAll(async () => {
  const db = await getDb();
  await seed(db);
  infosys = (await db.select().from(techPark).where(eq(techPark.name, "Infosys Electronic City")))[0].id;
  whitefield = (await db.select().from(techPark).where(eq(techPark.name, "ITPL Whitefield")))[0].id;
});

test("lists live parks before coming-soon ones", async () => {
  const parks = await listParks();
  expect(parks.slice(0, 4).every((p) => p.status === "live")).toBe(true);
  expect(parks.slice(4).every((p) => p.status === "coming_soon")).toBe(true);
});

test("each park counts the verified PGs in range", async () => {
  const parks = await listParks();
  expect(parks.find((p) => p.id === infosys)!.pgCount).toBe(7);
  expect(parks.find((p) => p.id === whitefield)!.pgCount).toBe(0);
});

test("search returns all verified in-range PGs sorted by score", async () => {
  const r = (await searchPgs(infosys, {}))!;
  expect(r).toHaveLength(7);
  expect(r.map((x) => x.score)).toEqual([...r.map((x) => x.score)].sort((a, b) => b - a));
  expect(r[0]).not.toHaveProperty("ownerPhone");
});

test("female filter excludes male-only PGs", async () => {
  const r = (await searchPgs(infosys, { gender: "female" }))!;
  expect(r.length).toBe(4);
  expect(r.every((x) => x.gender !== "male")).toBe(true);
});

test("rent is the cheapest room matching sharing", async () => {
  const r = (await searchPgs(infosys, { sharing: 1 }))!;
  expect(r.every((x) => x.matchingSharing === 1)).toBe(true);
  expect(r.find((x) => x.name === "Sample PG 2")!.rent).toBe(14000);
});

test("budget below every room gives an empty list", async () => {
  expect(await searchPgs(infosys, { maxRent: 1 })).toEqual([]);
});

test("coming-soon or unknown park gives null", async () => {
  expect(await searchPgs(whitefield, {})).toBeNull();
  expect(await searchPgs(99999, {})).toBeNull();
});

test("junk filter values are dropped", () => {
  expect(filtersSchema.parse({ max_rent: "abc", gender: "x", sharing: "9" })).toEqual({});
  expect(filtersSchema.parse({ max_rent: "9000", gender: "female", sharing: "2" }))
    .toEqual({ maxRent: 9000, gender: "female", sharing: 2 });
});

test("PG detail hides the owner's phone", async () => {
  const r = (await searchPgs(infosys, {}))!;
  const d = await getPg(r[0].id);
  expect(d).not.toBeNull();
  expect(d!.pg).not.toHaveProperty("ownerPhone");
  expect(d!.rooms.length).toBeGreaterThan(0);
});

test("unknown PG is null", async () => {
  expect(await getPg(99999)).toBeNull();
});

test("unverified PGs are not listed", async () => {
  const r = (await searchPgs(infosys, {}))!;
  expect(r.map((x) => x.name)).not.toContain("Sample PG 6");
  expect(r.every((x) => x.verifiedAt !== null)).toBe(true);
});

test("a card is marked estimated when either slot is estimated", async () => {
  const { commute, pg } = await import("@/db/schema");
  const db = await getDb();
  const [p] = await db.select().from(pg).where(eq(pg.name, "Sample PG 1"));
  await db.insert(commute).values([
    { pgId: p.id, techParkId: infosys, slot: "am", minutes: 20, source: "tomtom" },
    { pgId: p.id, techParkId: infosys, slot: "pm", minutes: 25, source: "estimate" },
  ]);
  const r = (await searchPgs(infosys, {}))!.find((x) => x.id === p.id)!;
  expect(r.commuteSource).toBe("estimate");
});

test("rooms without free beds don't set the price", async () => {
  const r = (await searchPgs(infosys, {}))!.find((x) => x.name === "Sample PG 2")!;
  expect(r.rent).toBe(10500); // its ₹8,500 room has no free bed
  expect(r.full).toBe(false);
});

test("a PG whose matching rooms are all full is listed last, marked full, priced from its cheapest matching room", async () => {
  const r = (await searchPgs(infosys, { sharing: 3 }))!;
  const last = r.at(-1)!;
  expect(last.name).toBe("Sample PG 2");
  expect(last.full).toBe(true);
  expect(last.rent).toBe(8500);
  expect(r.slice(0, -1).every((x) => !x.full)).toBe(true);
});

test("legacy sort links map to priorities, and junk is dropped", () => {
  expect(filtersSchema.parse({ sort: "rent" }).priority).toBe("price");
  expect(filtersSchema.parse({ sort: "commute" }).priority).toBe("commute");
  expect(filtersSchema.parse({ priority: "food" }).priority).toBe("food");
  expect(filtersSchema.parse({ priority: "cheap" }).priority).toBeUndefined();
  expect(filtersSchema.parse({ priority: "safety", sort: "rent" }).priority).toBe("safety");
});

test("price priority favours cheaper PGs, and results carry tags and coordinates", async () => {
  const balanced = (await searchPgs(infosys, {}))!;
  const price = (await searchPgs(infosys, { priority: "price" }))!;
  expect(price[0].rent).toBeLessThanOrEqual(balanced[0].rent);
  expect(price.every((x) => Array.isArray(x.tags))).toBe(true);
  expect(typeof price[0].lat).toBe("number");
});

test("home pins are verified PGs near live parks with their cheapest rent", async () => {
  const pins = await homePins();
  expect(pins.length).toBeGreaterThan(0);
  expect(pins.every((p) => p.rent > 0 && Number.isFinite(p.lat))).toBe(true);
  const pg1 = pins.find((p) => p.name === "Sample PG 1")!;
  expect(pg1.rent).toBe(7500);
});
