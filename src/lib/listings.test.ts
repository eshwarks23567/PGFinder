import { beforeAll, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { commute, pg, room, user } from "@/db/schema";
import { submitListing } from "./listings";
import { listingForm } from "./listings.fixture";

beforeAll(async () => {
  vi.stubEnv("TOMTOM_KEY", ""); vi.stubEnv("ORS_KEY", "");
  const db = await getDb();
  await seed(db);
  await db.insert(user).values(["l1@x.com", "l2@x.com", "l3@x.com"].map((id) => ({ id, email: id })));
});

test("a listing is saved unverified, marked as the owner's", async () => {
  const r = await submitListing("l1@x.com", listingForm({ name: "Owner One PG", onlineRating: "5", onlineSummary: "great" }));
  expect(r).toMatchObject({ ok: true, name: "Owner One PG" });
  const db = await getDb();
  const [p] = await db.select().from(pg).where(eq(pg.name, "Owner One PG"));
  expect(p).toMatchObject({ verifiedAt: null, source: "owner", submittedBy: "l1@x.com", onlineRating: null, onlineSummary: null });
  expect(await db.select().from(room).where(eq(room.pgId, p.id))).toHaveLength(2);
});

test("the fourth listing in a day is refused", async () => {
  for (const n of [1, 2, 3]) expect(await submitListing("l2@x.com", listingForm({ name: `Limit PG ${n}` }))).toMatchObject({ ok: true });
  expect(await submitListing("l2@x.com", listingForm({ name: "Limit PG 4" }))).toEqual({ error: "You've sent 3 listings today. Try again tomorrow." });
});

test("a listing needs the owner's confirmation", async () => {
  expect(await submitListing("l3@x.com", listingForm({ confirm: null }))).toEqual({ error: "Tick the box to confirm you own or manage this PG." });
});

test("a bad field is named in the error", async () => {
  const r = await submitListing("l3@x.com", listingForm({ ownerPhone: "123" }));
  expect("error" in r && r.error).toContain("10-digit");
});

test("the owner's number stays hidden unless they tick to show it", async () => {
  await submitListing("l3@x.com", listingForm({ name: "Hidden Phone PG" }));
  await submitListing("l3@x.com", listingForm({ name: "Shown Phone PG", phonePublic: "on" }));
  const db = await getDb();
  expect((await db.select().from(pg).where(eq(pg.name, "Hidden Phone PG")))[0].phonePublic).toBe(false);
  expect((await db.select().from(pg).where(eq(pg.name, "Shown Phone PG")))[0].phonePublic).toBe(true);
});

test("coordinates pasted as one pair are split", async () => {
  await submitListing("l1@x.com", listingForm({ name: "Pasted Pair PG", lat: "12.845600, 77.660300", lng: "" }));
  const [p] = await (await getDb()).select().from(pg).where(eq(pg.name, "Pasted Pair PG"));
  expect([p.lat, p.lng]).toEqual([12.8456, 77.6603]);
});

test("a listing doesn't wait for commute times", async () => {
  await submitListing("l1@x.com", listingForm({ name: "No Wait PG" }));
  const db = await getDb();
  const [p] = await db.select().from(pg).where(eq(pg.name, "No Wait PG"));
  expect(await db.select().from(commute).where(eq(commute.pgId, p.id))).toHaveLength(0);
});
