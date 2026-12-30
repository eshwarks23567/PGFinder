import { afterEach, expect, test, vi } from "vitest";
import { haversineKm, nextWeekdayAt, PARK_RADIUS_KM, refreshCommutes, travelMinutes } from "./commute";
import { getDb } from "@/db";
import { seed } from "@/db/seed";

const infosys = { lat: 12.8456, lng: 77.6603 }, wipro = { lat: 12.8399, lng: 77.677 };
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test("haversine distance Infosys EC to Wipro EC", () => {
  const km = haversineKm(infosys, wipro);
  expect(km).toBeGreaterThan(1.7);
  expect(km).toBeLessThan(2.1);
});

test("next weekday at 9 IST from a Saturday is Monday 03:30Z", () => {
  expect(nextWeekdayAt(9, new Date("2026-12-19T10:00:00Z")).toISOString()).toBe("2026-12-21T03:30:00.000Z");
});

test("next weekday at 9 IST early Monday is the same day", () => {
  expect(nextWeekdayAt(9, new Date("2026-12-21T03:00:00Z")).toISOString()).toBe("2026-12-21T03:30:00.000Z");
});

test("no keys gives a straight-line estimate", async () => {
  vi.stubEnv("TOMTOM_KEY", ""); vi.stubEnv("ORS_KEY", "");
  const r = await travelMinutes(infosys, wipro, new Date());
  expect(r).toEqual({ minutes: Math.round((haversineKm(infosys, wipro) * 1.4 / 18) * 60), source: "estimate" });
});

test("TomTom travel time when key is set", async () => {
  vi.stubEnv("TOMTOM_KEY", "k");
  vi.stubGlobal("fetch", vi.fn(() => json({ routes: [{ summary: { travelTimeInSeconds: 1500 } }] })));
  expect(await travelMinutes(infosys, wipro, new Date())).toEqual({ minutes: 25, source: "tomtom" });
});

test("TomTom failure falls through to ORS with peak multiplier", async () => {
  vi.stubEnv("TOMTOM_KEY", "k"); vi.stubEnv("ORS_KEY", "o");
  vi.stubGlobal("fetch", vi.fn((url: string) =>
    url.includes("tomtom") ? Promise.reject(new Error("quota")) : json({ routes: [{ summary: { duration: 1000 } }] })));
  expect(await travelMinutes(infosys, wipro, new Date())).toEqual({ minutes: 30, source: "ors" });
});

test("all providers failing falls through to the estimate", async () => {
  vi.stubEnv("TOMTOM_KEY", "k"); vi.stubEnv("ORS_KEY", "o");
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("", { status: 429 }))));
  expect((await travelMinutes(infosys, wipro, new Date())).source).toBe("estimate");
});

test("refreshCommutes writes am+pm for every in-range pair once, every park included", async () => {
  vi.stubEnv("TOMTOM_KEY", ""); vi.stubEnv("ORS_KEY", "");
  const db = await getDb();
  await seed(db);
  const { pg, techPark } = await import("@/db/schema");
  const [pgs, parks] = [await db.select().from(pg), await db.select().from(techPark)];
  const pairs = pgs.flatMap((p) => parks.filter((k) => haversineKm(p, k) <= PARK_RADIUS_KM)).length;
  expect(pairs).toBeGreaterThan(4 * 8); // more than the four Electronic City parks
  expect(await refreshCommutes()).toBe(pairs * 2);
  expect(await refreshCommutes()).toBe(0);
});

test("a provider outage keeps the existing traffic-based row", async () => {
  const { commute } = await import("@/db/schema");
  const db = await getDb();
  await db.update(commute).set({ minutes: 42, source: "tomtom" });
  vi.stubEnv("TOMTOM_KEY", "k"); vi.stubEnv("ORS_KEY", "");
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("quota"))));
  await refreshCommutes({ force: true });
  const rows = await db.select().from(commute);
  expect(rows.every((r) => r.source === "tomtom" && r.minutes === 42)).toBe(true);
});
