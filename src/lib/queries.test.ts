import { beforeAll, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { callLead, pg as pgTable, techPark } from "@/db/schema";
import { pgInput, savePg } from "./admin";
import { unconfirmedNear } from "./callLeads";
import { filtersSchema, getPark, getPg, homePins, listParks, searchAround, searchPgs } from "./queries";

let infosys: number, whitefield: number;
beforeAll(async () => {
  const db = await getDb();
  await seed(db);
  infosys = (await db.select().from(techPark).where(eq(techPark.name, "Infosys Electronic City")))[0].id;
  whitefield = (await db.select().from(techPark).where(eq(techPark.name, "ITPL Whitefield")))[0].id;
});

test("every park is listed, and a park with no PGs opens with an empty list", async () => {
  expect(await listParks()).toHaveLength(16);
  expect(await getPark(whitefield)).not.toBeNull();
  expect(await searchPgs(whitefield, {})).toEqual([]);
});

test("each park counts the verified PGs in range", async () => {
  const parks = await listParks();
  expect(parks.find((p) => p.id === infosys)!.pgCount).toBe(7);
  expect(parks.find((p) => p.id === whitefield)!.pgCount).toBe(0);
});

test("the count includes real PGs from OpenStreetMap that the park page lists", async () => {
  const db = await getDb();
  const [park] = await db.select().from(techPark).where(eq(techPark.id, whitefield));
  const at = { lat: park.lat + 0.01, lng: park.lng };
  await db.insert(callLead).values([
    { osmId: "node/9101", name: "Green Leaf PG", ...at },
    { osmId: "node/9102", name: "Nest Co-living", ...at },
    { osmId: "node/9103", name: "Govt Women's Hostel", ...at }, // the park page doesn't list it
    { osmId: "node/9104", name: "Closed PG", status: "skipped", ...at },
    { osmId: "node/9105", name: "Far PG", lat: park.lat + 0.5, lng: park.lng },
  ]);
  expect((await listParks()).find((p) => p.id === whitefield)!.pgCount).toBe(2);
  // The home count and the park page use one rule, so they can't disagree.
  expect((await unconfirmedNear(park)).length).toBe(2);
  await db.delete(callLead);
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

test("unknown park gives null", async () => {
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

test("public PG data leaves out who listed it", async () => {
  const d = (await getPg(1))!;
  expect(d.pg).not.toHaveProperty("submittedBy");
  expect(d.pg).not.toHaveProperty("source");
  expect(d.pg).not.toHaveProperty("ownerPhone");
});

test("an owner's listing stays hidden until verified, except to the admin", async () => {
  const input = pgInput.parse({
    name: "Hidden Owner PG", address: "1 Road", lat: 12.845, lng: 77.665, gender: "any", deposit: 1, noticeDays: 30,
    ownerPhone: "9845012345", phonePublic: true, onlineRating: null, onlineCount: null, rooms: [{ sharing: 2, rent: 8000, vacancies: 1 }],
  });
  const id = await savePg(null, input, { source: "owner" });
  expect(await getPg(id)).toBeNull();
  expect(await getPg(id, { admin: true })).not.toBeNull();
  await (await getDb()).update(pgTable).set({ verifiedAt: new Date() }).where(eq(pgTable.id, id));
  expect(await getPg(id)).not.toBeNull();
});

test("searching around a point finds the same PGs as the park there, with estimated commutes", async () => {
  const park = (await getPark(infosys))!;
  const around = await searchAround({ lat: park.lat, lng: park.lng }, {});
  expect(around.map((r) => r.id).sort()).toEqual((await searchPgs(infosys, {}))!.map((r) => r.id).sort());
  expect(around.every((r) => r.commuteSource === "estimate" && r.amMinutes !== null && r.distanceKm > 0)).toBe(true);
});

test("living near a point puts the closest PG with space first", async () => {
  const park = (await getPark(infosys))!;
  const r = await searchAround({ lat: park.lat, lng: park.lng }, {}, { near: true });
  const open = r.filter((x) => !x.full);
  expect(r[0].distanceKm).toBe(Math.min(...open.map((x) => x.distanceKm)));
  expect(r[0].tags).toContain("Closest");
});

test("a point with no PGs within 10 km gives an empty list", async () => {
  const park = (await getPark(whitefield))!;
  expect(await searchAround({ lat: park.lat, lng: park.lng }, {})).toEqual([]);
});

test("km keeps only 1, 2 or 5 and narrows the search to that distance", async () => {
  expect(filtersSchema.parse({ km: "2" })).toEqual({ km: 2 });
  for (const km of ["0", "3", "abc", "-1"]) expect(filtersSchema.parse({ km })).toEqual({});
  const all = (await searchPgs(infosys, {}))!;
  const near = (await searchPgs(infosys, { km: 1 }))!;
  expect(near.length).toBeGreaterThan(0);
  expect(near.length).toBeLessThan(all.length);
  expect(near.every((r) => r.distanceKm <= 1)).toBe(true);
});
