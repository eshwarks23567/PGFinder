import { count, countDistinct, desc, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { lead, pg, review, room, techPark, visit, waitlist } from "@/db/schema";
import { normalizeIndianPhone } from "./phone";

const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const blankToNull = (v: unknown) => (v === "" || v === undefined ? null : v);

export const pgInput = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(300),
  lat: z.coerce.number().min(12.7, "must be in Bengaluru (12.7 to 13.3)").max(13.3, "must be in Bengaluru (12.7 to 13.3)"),
  lng: z.coerce.number().min(77.3, "must be in Bengaluru (77.3 to 77.9)").max(77.9, "must be in Bengaluru (77.3 to 77.9)"),
  gender: z.enum(["male", "female", "any"]),
  deposit: int(0, 500000),
  noticeDays: int(0, 180),
  rules: z.string().trim().max(2000).default(""),
  food: z.string().trim().max(500).default(""),
  ownerPhone: z.string().transform((v, ctx) => {
    const n = normalizeIndianPhone(v);
    if (!n) ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number." });
    return n ?? "";
  }),
  phonePublic: z.boolean(),
  onlineRating: z.preprocess(blankToNull, z.coerce.number().min(1).max(5).nullable()),
  onlineCount: z.preprocess(blankToNull, z.coerce.number().int().min(0).nullable()),
  onlineSummary: z.string().trim().max(600).default(""),
  rooms: z.array(z.object({ sharing: int(1, 4), rent: int(1000, 100000), vacancies: int(0, 50) }))
    .min(1, "Add at least one room type with a rent."),
});
export type PgInput = z.infer<typeof pgInput>;

/** Admin form → pgInput shape. Room rows are fixed: one per sharing 1–4, skipped when rent is blank. */
export function pgFormValues(fd: FormData) {
  const s = (k: string) => String(fd.get(k) ?? "");
  // Google Maps copies "12.8456, 77.6603" as one string; accept it pasted into the latitude box.
  const [lat, lng] = s("lat").includes(",") ? s("lat").split(",").map((x) => x.trim()) : [s("lat"), s("lng")];
  return {
    name: s("name"), address: s("address"), lat, lng, gender: s("gender"),
    deposit: s("deposit"), noticeDays: s("noticeDays"), rules: s("rules"), food: s("food"),
    ownerPhone: s("ownerPhone"), phonePublic: fd.get("phonePublic") === "on",
    onlineRating: s("onlineRating"), onlineCount: s("onlineCount"), onlineSummary: s("onlineSummary"),
    rooms: [1, 2, 3, 4].filter((n) => s(`rent${n}`)).map((n) => ({ sharing: n, rent: s(`rent${n}`), vacancies: s(`vacancies${n}`) || "0" })),
  };
}

/** extra applies to new PGs only: where the listing came from and who sent it. */
export async function savePg(id: number | null, input: PgInput, extra: { source?: "admin" | "owner" | "import"; submittedBy?: string } = {}): Promise<number> {
  const db = await getDb();
  const { rooms, onlineSummary, ...fields } = input;
  const values = { ...fields, onlineSummary: onlineSummary || null };
  return db.transaction(async (tx) => {
    let pgId = id;
    if (pgId === null) {
      const onlineCheckedAt = values.onlineRating !== null || values.onlineSummary ? new Date() : null;
      pgId = (await tx.insert(pg).values({ ...values, ...extra, onlineCheckedAt }).returning({ id: pg.id }))[0].id;
    } else {
      const [old] = await tx.select().from(pg).where(eq(pg.id, pgId));
      const changed = old.onlineRating !== values.onlineRating || old.onlineCount !== values.onlineCount ||
        (old.onlineSummary ?? null) !== values.onlineSummary;
      await tx.update(pg).set({ ...values, ...(changed ? { onlineCheckedAt: new Date() } : {}) }).where(eq(pg.id, pgId));
      await tx.delete(room).where(eq(room.pgId, pgId));
    }
    await tx.insert(room).values(rooms.map((r) => ({ ...r, pgId: pgId! })));
    return pgId;
  });
}

/** PGs nobody has checked yet (owner listings, imports, admin drafts), newest first. */
export async function waitingPgs() {
  const db = await getDb();
  return db.select({ id: pg.id, name: pg.name, source: pg.source, createdAt: pg.createdAt })
    .from(pg).where(isNull(pg.verifiedAt)).orderBy(desc(pg.createdAt));
}

export async function markVerified(id: number): Promise<void> {
  const db = await getDb();
  await db.update(pg).set({ verifiedAt: new Date() }).where(eq(pg.id, id));
}

export async function metrics() {
  const db = await getDb();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [{ visitors }] = await db.select({ visitors: countDistinct(visit.visitorId) }).from(visit)
    .where(gte(visit.day, since.toISOString().slice(0, 10)));
  const [{ leads }] = await db.select({ leads: count() }).from(lead).where(gte(lead.createdAt, since));
  const waitlistByPark = await db.select({ park: techPark.name, count: count() })
    .from(waitlist).innerJoin(techPark, eq(waitlist.techParkId, techPark.id)).groupBy(techPark.name);
  const [{ verified }] = await db.select({ verified: count() }).from(pg).where(isNotNull(pg.verifiedAt));
  const byStatus = await db.select({ status: review.status, n: count() }).from(review).groupBy(review.status);
  const n = (s: string) => byStatus.find((r) => r.status === s)?.n ?? 0;
  return {
    visitors30d: visitors,
    leads30d: leads,
    contactsPerVisitor: visitors ? Math.round((leads / visitors) * 100) / 100 : 0,
    waitlistByPark,
    verifiedPgs: verified,
    reviews: { pending: n("pending"), approved: n("approved") },
  };
}

export async function pendingReviews() {
  const db = await getDb();
  return db.select({
    id: review.id, pg: pg.name, pgId: pg.id, userId: review.userId, food: review.food, cleanliness: review.cleanliness,
    safety: review.safety, depositReturned: review.depositReturned, text: review.text, proofMime: review.proofMime,
    createdAt: review.createdAt,
  }).from(review).innerJoin(pg, eq(review.pgId, pg.id))
    .where(eq(review.status, "pending")).orderBy(review.createdAt);
}

/** Deletes the invented "Sample PG n" listings; their rooms, photos, commutes and reviews go with them by cascade. */
export async function removeSamples(): Promise<number> {
  const db = await getDb();
  return (await db.delete(pg).where(sql`${pg.name} ~ '^Sample PG [0-9]+$'`).returning({ id: pg.id })).length;
}
