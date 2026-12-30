import { beforeAll, expect, test, vi } from "vitest";
import { getDb } from "@/db";
import { findPlaces, inBengaluru } from "./places";

const ok = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
const KORA = [
  { display_name: "Koramangala, Bengaluru South City Corporation, Bengaluru, Karnataka, 560034, India", lat: "12.9352", lon: "77.6245" },
  { display_name: "Koramangala 5th Block, Koramangala, Bengaluru, Karnataka, India", lat: "12.9343", lon: "77.6190" },
];
const DOWN = "Place search isn't working right now. Try again, or pick a tech park.";

beforeAll(async () => { await getDb(); });

test("finds places in Bengaluru and remembers them", async () => {
  const f = ok(KORA);
  expect(await findPlaces("Koramangala", f)).toEqual([
    { label: "Koramangala, Bengaluru South City Corporation, Bengaluru", lat: 12.9352, lng: 77.6245 },
    { label: "Koramangala 5th Block, Koramangala, Bengaluru", lat: 12.9343, lng: 77.619 },
  ]);
  expect(await findPlaces("Koramangala", f)).toHaveLength(2);
  expect(f).toHaveBeenCalledTimes(1);
  const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toContain("bounded=1");
  expect(url).toContain("countrycodes=in");
  expect((init.headers as Record<string, string>)["User-Agent"]).toBe("PG-Finder/1.0");
});

test("the same place typed differently shares one cache entry", async () => {
  const f = ok(KORA);
  await findPlaces("  HSR   Layout ", f);
  await findPlaces("hsr layout", f);
  expect(f).toHaveBeenCalledTimes(1);
});

test("an empty answer is remembered too", async () => {
  const f = ok([]);
  expect(await findPlaces("Nowhereville", f)).toEqual([]);
  expect(await findPlaces("nowhereville", f)).toEqual([]);
  expect(f).toHaveBeenCalledTimes(1);
});

test("a failing service gives a clear error and isn't cached", async () => {
  const down = vi.fn(async () => { throw new Error("offline"); });
  expect(await findPlaces("Indiranagar", down)).toEqual({ error: DOWN });
  const broken = vi.fn(async () => new Response("oops", { status: 500 }));
  expect(await findPlaces("Indiranagar", broken)).toEqual({ error: DOWN });
  const f = ok(KORA);
  await findPlaces("Indiranagar", f);
  expect(f).toHaveBeenCalledTimes(1);
});

test("short or long queries are refused without asking", async () => {
  const f = ok(KORA);
  expect(await findPlaces("ab", f)).toEqual({ error: "Type at least 3 letters." });
  expect(await findPlaces("x".repeat(101), f)).toEqual({ error: "Type a shorter place name." });
  expect(f).not.toHaveBeenCalled();
});

test("inBengaluru", () => {
  expect(inBengaluru(12.97, 77.59)).toBe(true);
  expect(inBengaluru(0, 0)).toBe(false);
  expect(inBengaluru(19, 72.8)).toBe(false);
  expect(inBengaluru(NaN, 77.6)).toBe(false);
});

test("lookups are spaced at least a second apart (OpenStreetMap's limit)", async () => {
  const at: number[] = [];
  const f = vi.fn(async () => { at.push(Date.now()); return new Response("[]", { status: 200 }); });
  await Promise.all([findPlaces("spacing one", f), findPlaces("spacing two", f)]);
  expect(f).toHaveBeenCalledTimes(2);
  expect(at[1] - at[0]).toBeGreaterThanOrEqual(1000);
});
