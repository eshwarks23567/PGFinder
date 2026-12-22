import { expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { seed } from "./seed";
import { pg, room, techPark } from "./schema";

test("seed loads parks, PGs and rooms", async () => {
  const db = await getDb();
  await seed(db);
  const parks = await db.select().from(techPark);
  expect(parks.filter((p) => p.status === "live")).toHaveLength(4);
  expect(parks.filter((p) => p.status === "coming_soon")).toHaveLength(12);
  const pgs = await db.select().from(pg);
  expect(pgs).toHaveLength(8);
  for (const p of pgs) {
    const rooms = await db.select().from(room).where(eq(room.pgId, p.id));
    expect(rooms.length).toBeGreaterThanOrEqual(1);
  }
});

test("seeding again adds nothing twice and moves Manyata to North Bengaluru", async () => {
  const db = await getDb();
  await seed(db);
  await seed(db);
  const parks = await db.select().from(techPark);
  expect(new Set(parks.map((p) => p.name)).size).toBe(parks.length);
  expect(parks).toHaveLength(16);
  expect(await db.select().from(pg)).toHaveLength(8);
  expect(parks.find((p) => p.name === "Manyata Tech Park")!.cluster).toBe("North Bengaluru");
  expect(parks.find((p) => p.name === "Global Village Tech Park")!.status).toBe("coming_soon");
});
