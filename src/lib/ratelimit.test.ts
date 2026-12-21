import { beforeAll, expect, test } from "vitest";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { lead, pg } from "@/db/schema";
import { ipHash, tooMany } from "./ratelimit";

beforeAll(async () => seed(await getDb()));

test("tooMany counts the caller's recent rows", async () => {
  const db = await getDb();
  const [{ id }] = await db.select({ id: pg.id }).from(pg).limit(1);
  await db.insert(lead).values({ pgId: id, channel: "call", ipHash: "h1" });
  expect(await tooMany("lead", "h1", 2, 10)).toBe(false);
  await db.insert(lead).values({ pgId: id, channel: "call", ipHash: "h1" });
  expect(await tooMany("lead", "h1", 2, 10)).toBe(true);
  expect(await tooMany("lead", "other", 2, 10)).toBe(false);
});

test("ipHash uses the first forwarded IP and never returns the raw IP", () => {
  const a = ipHash(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" } }));
  const b = ipHash(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4" } }));
  expect(a).toBe(b);
  expect(a).not.toContain("1.2.3.4");
});
