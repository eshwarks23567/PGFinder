import { beforeAll, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { lead, pg, room, visit } from "@/db/schema";
import { metrics, pgInput, removeSamples, savePg, waitingPgs } from "./admin";

vi.mock("@/auth", () => ({ currentUser: async () => ({ id: "x@y.com", email: "x@y.com", name: "" }) }));

const valid = {
  name: "Test PG", address: "Hosa Road", lat: 12.84, lng: 77.67, gender: "any", deposit: 10000, noticeDays: 30,
  rules: "", food: "", ownerPhone: "+91 98450 12345", phonePublic: true,
  onlineRating: null, onlineCount: null, onlineSummary: "",
  rooms: [{ sharing: 1, rent: 12000, vacancies: 1 }, { sharing: 2, rent: 9000, vacancies: 2 }, { sharing: 3, rent: 7000, vacancies: 0 }],
};

beforeAll(async () => seed(await getDb()));

test("savePg creates a PG with its rooms and a normalized phone", async () => {
  const id = await savePg(null, pgInput.parse(valid));
  const db = await getDb();
  const [p] = await db.select().from(pg).where(eq(pg.id, id));
  expect(p.ownerPhone).toBe("919845012345");
  expect(await db.select().from(room).where(eq(room.pgId, id))).toHaveLength(3);
});

test("saving again replaces the rooms", async () => {
  const id = await savePg(null, pgInput.parse(valid));
  await savePg(id, pgInput.parse({ ...valid, rooms: [{ sharing: 2, rent: 9500, vacancies: 1 }] }));
  const rooms = await (await getDb()).select().from(room).where(eq(room.pgId, id));
  expect(rooms.map((r) => r.rent)).toEqual([9500]);
});

test("online fields stamp the checked date", async () => {
  const id = await savePg(null, pgInput.parse({ ...valid, onlineRating: 4.2, onlineCount: 50 }));
  const [p] = await (await getDb()).select().from(pg).where(eq(pg.id, id));
  expect(p.onlineCheckedAt).not.toBeNull();
});

test("bad input is rejected", () => {
  expect(pgInput.safeParse({ ...valid, lat: 20 }).success).toBe(false);
  expect(pgInput.safeParse({ ...valid, ownerPhone: "12345" }).success).toBe(false);
  expect(pgInput.safeParse({ ...valid, rooms: [] }).success).toBe(false);
  expect(pgInput.safeParse({ ...valid, onlineRating: 7 }).success).toBe(false);
});

test("contacts per visitor = leads / visitors over 30 days", async () => {
  const db = await getDb();
  const today = new Date().toISOString().slice(0, 10);
  await db.insert(visit).values([{ day: today, visitorId: "a" }, { day: today, visitorId: "b" }]);
  const [{ id }] = await db.select({ id: pg.id }).from(pg).limit(1);
  await db.insert(lead).values({ pgId: id, channel: "call", ipHash: "h" });
  const m = await metrics();
  expect(m.visitors30d).toBe(2);
  expect(m.leads30d).toBe(1);
  expect(m.contactsPerVisitor).toBe(0.5);
  expect(m.reviews.approved).toBe(3);
});

test("proof files are hidden from non-admins", async () => {
  vi.stubEnv("ADMIN_EMAILS", "admin@example.com");
  const { GET } = await import("@/app/api/admin/proof/[id]/route");
  const res = await GET(new Request("http://x/api/admin/proof/1"), { params: Promise.resolve({ id: "1" }) });
  expect(res.status).toBe(404);
  vi.unstubAllEnvs();
});

test("unverified PGs wait for a check, newest first, with where they came from", async () => {
  const older = await savePg(null, pgInput.parse({ ...valid, name: "Older Waiting" }), { source: "import" });
  const newer = await savePg(null, pgInput.parse({ ...valid, name: "Newer Waiting" }), { source: "owner" });
  const db = await getDb();
  await db.update(pg).set({ createdAt: new Date(Date.now() - 60_000) }).where(eq(pg.id, older));
  const waiting = await waitingPgs();
  const ids = waiting.map((w) => w.id);
  expect(ids.indexOf(newer)).toBeLessThan(ids.indexOf(older));
  expect(waiting.find((w) => w.id === newer)).toMatchObject({ name: "Newer Waiting", source: "owner" });
  const verified = (await db.select({ id: pg.id, at: pg.verifiedAt }).from(pg)).filter((p) => p.at).map((p) => p.id);
  expect(ids.some((id) => verified.includes(id))).toBe(false);
});

test("removeSamples deletes only the Sample PGs", async () => {
  const db = await getDb();
  const real = await savePg(null, pgInput.parse({ ...valid, name: "Real PG" }));
  expect(await removeSamples()).toBe(8);
  const names = (await db.select({ name: pg.name }).from(pg)).map((r) => r.name);
  expect(names.some((n) => /^Sample PG \d+$/.test(n))).toBe(false);
  expect((await db.select().from(pg).where(eq(pg.id, real)))[0]?.name).toBe("Real PG");
});
