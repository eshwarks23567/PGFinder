import { beforeAll, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { callLead, pg, techPark } from "@/db/schema";
import { addedAs, getLead, leadMobile, leadsNear, markLeadAdded, nameGender, refreshCallLeads, setLeadStatus, unconfirmedNear } from "./callLeads";
import { estimateMinutes } from "./commute";

const overpass = (elements: unknown[]) => vi.fn(async () => new Response(JSON.stringify({ elements }), { status: 200 }));
const SAI = {
  type: "node", id: 101, lat: 12.8450, lon: 77.6650,
  tags: { name: "Sri Sai PG for Ladies", phone: "+91 98450 12345", "addr:housenumber": "12", "addr:street": "Neeladri Road", "addr:suburb": "Electronic City" },
};
const COLLEGE = { type: "way", id: 202, center: { lat: 12.85, lon: 77.66 }, tags: { name: "Govt Engineering College Hostel" } };
const NONAME = { type: "node", id: 303, lat: 12.85, lon: 77.66, tags: { tourism: "hostel" } };
const ZOLO = { type: "way", id: 404, center: { lat: 13.0490, lon: 77.6200 }, tags: { name: "Zolo Stay Co-living" } };

let infosys: number, manyata: number;
beforeAll(async () => {
  const db = await getDb();
  await seed(db);
  const parks = await db.select().from(techPark);
  infosys = parks.find((p) => p.name === "Infosys Electronic City")!.id;
  manyata = parks.find((p) => p.name === "Manyata Tech Park")!.id;
});

test("refresh keeps PGs and drops colleges and unnamed places", async () => {
  const f = overpass([SAI, COLLEGE, NONAME, ZOLO]);
  expect(await refreshCallLeads(f)).toEqual({ added: 2, updated: 0 });
  expect(f).toHaveBeenCalledTimes(1);
  const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
  expect((init.headers as Record<string, string>)["User-Agent"]).toBe("PG-Finder/1.0");
  expect(await getLead("node/101")).toMatchObject({
    name: "Sri Sai PG for Ladies", address: "12, Neeladri Road, Electronic City", phone: "+91 98450 12345", status: "new",
  });
  expect(await getLead("way/404")).toMatchObject({ lat: 13.049, lng: 77.62, address: "", phone: null });
  expect(await getLead("way/202")).toBeNull();
  expect(await getLead("node/303")).toBeNull();
});

test("a second refresh updates details but keeps status", async () => {
  await setLeadStatus("way/404", "skipped");
  const changed = { ...SAI, tags: { ...SAI.tags, phone: undefined, "contact:phone": "080 2345 6789" } };
  expect(await refreshCallLeads(overpass([changed, ZOLO]))).toEqual({ added: 0, updated: 2 });
  expect((await getLead("node/101"))?.phone).toBe("080 2345 6789");
  expect((await getLead("way/404"))?.status).toBe("skipped");
});

test("leadsNear lists new leads within 10 km of the park, nearest first, and skipped only on request", async () => {
  await refreshCallLeads(overpass([SAI, ZOLO, { type: "node", id: 505, lat: 12.86, lon: 77.67, tags: { name: "Comfort Paying Guest" } }]));
  const near = await leadsNear(infosys);
  expect(near.map((l) => l.osmId)).toEqual(["node/101", "node/505"]);
  expect(near[0].km).toBeLessThan(near[1].km);
  expect(await leadsNear(manyata)).toEqual([]);
  expect((await leadsNear(manyata, { skipped: true })).map((l) => l.osmId)).toEqual(["way/404"]);
});

test("an Overpass failure is an error", async () => {
  const err = { error: "OpenStreetMap didn't answer. Try again in a minute." };
  expect(await refreshCallLeads(vi.fn(async () => { throw new Error("down"); }))).toEqual(err);
  expect(await refreshCallLeads(vi.fn(async () => new Response("busy", { status: 504 })))).toEqual(err);
});

test("markLeadAdded links the PG, and deleting the PG keeps the lead", async () => {
  const db = await getDb();
  const [p] = await db.select().from(pg).limit(1);
  await markLeadAdded("node/505", p.id);
  expect(await getLead("node/505")).toMatchObject({ status: "added", pgId: p.id });
  expect((await leadsNear(infosys)).map((l) => l.osmId)).toEqual(["node/101"]);
  await db.delete(pg).where(eq(pg.id, p.id));
  expect(await getLead("node/505")).toMatchObject({ status: "added", pgId: null });
});

test("leadMobile takes the first mobile and never a Bengaluru landline", () => {
  expect(leadMobile("098450 12345, 080 2345 6789")).toBe("919845012345");
  expect(leadMobile("080 2345 6789; +91 98450 12345")).toBe("919845012345");
  expect(leadMobile("+91 80 1234 5678")).toBeNull();
  expect(leadMobile("+91-80-2345-6789")).toBeNull();
  expect(leadMobile("+91 80501 23456")).toBe("918050123456");
  expect(leadMobile(null)).toBeNull();
});

test("leadMobile skips landlines written without spaces", () => {
  for (const landline of ["+918023456789", "08023456789", "+91 8023456789", "080.2345.6789"]) expect(leadMobile(landline)).toBeNull();
  expect(leadMobile("80501 23456")).toBe("918050123456");
  expect(leadMobile("+91 98450-12345")).toBe("919845012345");
});

test("addedAs names the PG a lead already became, until that PG is deleted", async () => {
  const db = await getDb();
  await refreshCallLeads(overpass([{ type: "node", id: 606, lat: 12.85, lon: 77.66, tags: { name: "Twice PG" } }]));
  expect(await addedAs("node/606")).toBeNull();
  expect(await addedAs("junk")).toBeNull();
  const [p] = await db.select().from(pg).limit(1);
  await markLeadAdded("node/606", p.id);
  expect(await addedAs("node/606")).toBe(p.id);
  await db.delete(pg).where(eq(pg.id, p.id));
  expect(await addedAs("node/606")).toBeNull();
});

test("unconfirmedNear lists PGs still to call, nearest first, without phones", async () => {
  const db = await getDb();
  const at = { lat: 12.95, lng: 77.70 };
  const node = (id: number, name: string, lat: number, tags: Record<string, string> = {}) => ({ type: "node", id, lat, lon: 77.70, tags: { name, ...tags } });
  await refreshCallLeads(overpass([
    node(701, "Near PG", 12.951, { phone: "+91 98450 12345", "addr:street": "Outer Ring Road" }),
    node(702, "Next PG", 12.955),
    node(703, "Third PG", 12.96),
    node(704, "Skipped PG", 12.9505),
    node(705, "Added PG", 12.9502),
    node(706, "Far PG", 13.09),
    node(707, "Women's Hostel", 12.9501),
    node(708, "Stanza Co-living", 12.958),
  ]));
  await setLeadStatus("node/704", "skipped");
  const [p] = await db.select().from(pg).limit(1);
  await markLeadAdded("node/705", p.id);
  const rows = await unconfirmedNear(at, {}, 2);
  expect(rows.map((r) => r.name)).toEqual(["Near PG", "Next PG"]);
  expect(Object.keys(rows[0])).toEqual(["osmId", "name", "address", "area", "lat", "lng", "km", "minutes", "gender"]);
  expect(rows[0].minutes).toBe(estimateMinutes({ lat: 12.951, lng: 77.70 }, at));
  expect(rows[0]).toMatchObject({ osmId: "node/701", address: "Outer Ring Road" });
  // A bare "Women's Hostel" is usually a campus or college building; publicly, only names that say PG or co-living.
  expect((await unconfirmedNear(at)).map((r) => r.name)).toEqual(["Near PG", "Next PG", "Stanza Co-living", "Third PG"]);
  // Third PG is 1.1 km away, so "Within 1 km" drops it.
  expect((await unconfirmedNear(at, { km: 1 })).map((r) => r.name)).toEqual(["Near PG", "Next PG", "Stanza Co-living"]);
});

test("streets named after PGs are neither stored nor listed", async () => {
  const db = await getDb();
  const at = { lat: 13.25, lng: 77.4 };
  await refreshCallLeads(overpass([
    { type: "way", id: 801, center: { lat: 13.251, lon: 77.4 }, tags: { name: "Queenhills PG Road", highway: "residential" } },
    { type: "node", id: 802, lat: 13.252, lon: 77.4, tags: { name: "Sri Ganesh PG Road" } },
    { type: "node", id: 803, lat: 13.253, lon: 77.4, tags: { name: "Lakeview PG" } },
  ]));
  expect(await getLead("way/801")).toBeNull();
  expect(await getLead("node/802")).toBeNull();
  // Rows stored before this rule existed stay hidden too.
  await db.insert(callLead).values({ osmId: "way/804", name: "Old PG Cross", lat: 13.2505, lng: 77.4 });
  expect((await unconfirmedNear(at)).map((r) => r.name)).toEqual(["Lakeview PG"]);
});

test("refresh names each PG after the nearest neighbourhood", async () => {
  const place = (id: number, name: string, lat: number, lon: number) => ({ type: "node", id, lat, lon, tags: { place: "suburb", name } });
  await refreshCallLeads(overpass([SAI, place(9001, "Electronic City Phase 1", 12.846, 77.666), place(9002, "Hebbal", 13.0, 77.6)]));
  expect((await getLead("node/101"))?.area).toBe("Electronic City Phase 1");
  expect(await getLead("node/9001")).toBeNull();
});

test("nameGender reads Ladies or Gents only from what the name says", () => {
  expect(nameGender("Sri Sai PG for Ladies")).toBe("female");
  expect(nameGender("Amulya Women's PG")).toBe("female");
  expect(nameGender("GMR pg for gents")).toBe("male");
  expect(nameGender("Atithi Executive PG for Men")).toBe("male");
  expect(nameGender("Sri Srinivasa Ladies and Gents PG")).toBe("any");
  expect(nameGender("Bluebell PG")).toBeNull();
});

test("unconfirmedNear filters by the gender in the name and carries the area", async () => {
  const at = { lat: 13.6, lng: 77.4 };
  const node = (id: number, name: string, lat: number) => ({ type: "node", id, lat, lon: 77.4, tags: { name } });
  await refreshCallLeads(overpass([
    node(901, "Rose PG for Ladies", 13.601), node(902, "Lion PG for Gents", 13.602),
    node(903, "Ladies and Gents PG", 13.603), node(904, "Plain PG", 13.604),
    { type: "node", id: 9101, lat: 13.6, lon: 77.4, tags: { place: "neighbourhood", name: "Test Nagar" } },
  ]));
  expect((await unconfirmedNear(at, { gender: "male" })).map((r) => r.name)).toEqual(["Lion PG for Gents", "Ladies and Gents PG"]);
  expect((await unconfirmedNear(at, { gender: "female" })).map((r) => r.gender)).toEqual(["female", "any"]);
  const all = await unconfirmedNear(at);
  expect(all.map((r) => r.gender)).toEqual(["female", "male", "any", null]);
  expect(all.every((r) => r.area === "Test Nagar")).toBe(true);
});

test("a nearby suburb names the area before a smaller neighbourhood; a far one doesn't", async () => {
  const place = (id: number, kind: string, name: string, lat: number) => ({ type: "node", id, lat, lon: 77.2, tags: { place: kind, name } });
  const pgAt = (id: number, lat: number) => ({ type: "node", id, lat, lon: 77.2, tags: { name: `PG ${id}` } });
  // PG 951: suburb 1.7 km away, neighbourhood 0.3 km away. PG 952: suburb 5 km away, neighbourhood 0.2 km away.
  await refreshCallLeads(overpass([
    pgAt(951, 13.7), place(9201, "suburb", "HSR Layout", 13.715), place(9202, "neighbourhood", "Sector 7", 13.7027),
    pgAt(952, 13.9), place(9203, "suburb", "Far Suburb", 13.945), place(9204, "quarter", "Phase 1", 13.9018),
  ]));
  expect((await getLead("node/951"))?.area).toBe("HSR Layout");
  expect((await getLead("node/952"))?.area).toBe("Phase 1");
});
