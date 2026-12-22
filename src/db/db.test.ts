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

test("an existing database gets missing parks and new area names", async () => {
  const db = await getDb();
  await seed(db);
  await db.update(techPark).set({ cluster: "Manyata" }).where(eq(techPark.name, "Manyata Tech Park"));
  await db.delete(techPark).where(eq(techPark.name, "Global Village Tech Park"));
  await seed(db);
  const parks = await db.select().from(techPark);
  expect(parks.find((p) => p.name === "Manyata Tech Park")!.cluster).toBe("North Bengaluru");
  expect(parks.filter((p) => p.name === "Global Village Tech Park")).toHaveLength(1);
});

test("on a real database, seeding adds parks but never sample PGs", async () => {
  const db = await getDb();
  await seed(db);
  await db.delete(techPark).where(eq(techPark.name, "EPIP Zone"));
  const pgsBefore = (await db.select().from(pg)).length;
  process.env.DATABASE_URL = "postgres://example.invalid/db";
  try {
    await seed(db);
  } finally {
    delete process.env.DATABASE_URL;
  }
  expect((await db.select().from(techPark)).filter((p) => p.name === "EPIP Zone")).toHaveLength(1);
  expect(await db.select().from(pg)).toHaveLength(pgsBefore);
});
