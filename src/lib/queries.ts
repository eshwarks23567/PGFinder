import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { commute, photo, pg, review, room, techPark, user } from "@/db/schema";
import { haversineKm, PARK_RADIUS_KM, type Source } from "./commute";
import { rankPgs, type Candidate, type Ranked } from "./rank";

export type Park = typeof techPark.$inferSelect;
export type Filters = { maxRent?: number; gender?: "male" | "female"; sharing?: 1 | 2 | 3 | 4; sort?: "commute" | "rent" };

const opt = <T extends z.ZodTypeAny>(s: T) => s.optional().catch(undefined);
export const filtersSchema = z
  .object({
    max_rent: opt(z.coerce.number().int().positive()),
    gender: opt(z.enum(["male", "female"])),
    sharing: opt(z.coerce.number().int().min(1).max(4)),
    sort: opt(z.enum(["commute", "rent"])),
  })
  .transform(({ max_rent, ...f }) => ({ ...f, maxRent: max_rent }) as Filters);

type PublicPg = Omit<typeof pg.$inferSelect, "ownerPhone">;
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropping the field is the point
const withoutPhone = ({ ownerPhone: _, ...rest }: typeof pg.$inferSelect): PublicPg => rest;

export type SearchResult = Ranked<Candidate> & {
  name: string;
  address: string;
  gender: "male" | "female" | "any";
  verifiedAt: Date | null;
  reviewCount: number;
  onlineCount: number | null;
  commuteSource: Source | null;
  matchingSharing: number;
  lat: number;
  lng: number;
};

/** Live parks first. pgCount = verified PGs in range, the same set searchPgs starts from. */
export async function listParks(): Promise<(Park & { pgCount: number })[]> {
  const db = await getDb();
  const parks = await db.select().from(techPark).orderBy(asc(techPark.name));
  const pgs = await db.select({ lat: pg.lat, lng: pg.lng }).from(pg).where(isNotNull(pg.verifiedAt));
  const withCount = parks.map((p) => ({ ...p, pgCount: pgs.filter((x) => haversineKm(x, p) <= PARK_RADIUS_KM).length }));
  return [...withCount.filter((p) => p.status === "live"), ...withCount.filter((p) => p.status !== "live")];
}

/** Price pins for the home map: verified PGs near any live park, each with its cheapest room. */
export async function homePins(): Promise<{ id: number; name: string; lat: number; lng: number; rent: number }[]> {
  const db = await getDb();
  const live = await db.select().from(techPark).where(eq(techPark.status, "live"));
  const pgs = (await db.select({ id: pg.id, name: pg.name, lat: pg.lat, lng: pg.lng }).from(pg).where(isNotNull(pg.verifiedAt)))
    .filter((p) => live.some((park) => haversineKm(p, park) <= PARK_RADIUS_KM));
  if (!pgs.length) return [];
  const rooms = await db.select({ pgId: room.pgId, rent: room.rent }).from(room).where(inArray(room.pgId, pgs.map((p) => p.id)));
  return pgs.flatMap((p) => {
    const rents = rooms.filter((r) => r.pgId === p.id).map((r) => r.rent);
    return rents.length ? [{ ...p, rent: Math.min(...rents) }] : [];
  });
}

export async function getPark(id: number): Promise<Park | null> {
  const db = await getDb();
  return (await db.select().from(techPark).where(eq(techPark.id, id)))[0] ?? null;
}

async function reviewStats(pgIds: number[]) {
  if (!pgIds.length) return new Map<number, { avg: number; count: number }>();
  const db = await getDb();
  const rows = await db.select().from(review)
    .where(and(inArray(review.pgId, pgIds), eq(review.status, "approved")));
  const acc = new Map<number, { sum: number; count: number }>();
  for (const r of rows) {
    const a = acc.get(r.pgId) ?? { sum: 0, count: 0 };
    a.sum += (r.food + r.cleanliness + r.safety) / 3;
    a.count++;
    acc.set(r.pgId, a);
  }
  return new Map([...acc].map(([id, a]) => [id, { avg: a.sum / a.count, count: a.count }]));
}

/** null when the park is unknown or not live. */
// ponytail: loads all PGs and filters in JS; fine for a few thousand PGs, move filters into SQL beyond that.
export async function searchPgs(parkId: number, f: Filters): Promise<SearchResult[] | null> {
  const park = await getPark(parkId);
  if (!park || park.status !== "live") return null;
  const db = await getDb();

  // Spec anti-goal: no listing without a last-verified date. Unverified PGs stay reachable by link (QR posters).
  const pgs = (await db.select().from(pg)).filter((p) => p.verifiedAt !== null &&
    haversineKm(p, park) <= PARK_RADIUS_KM && (!f.gender || p.gender === f.gender || p.gender === "any"));
  const ids = pgs.map((p) => p.id);
  if (!ids.length) return [];
  const rooms = await db.select().from(room).where(inArray(room.pgId, ids));
  const commutes = await db.select().from(commute)
    .where(and(inArray(commute.pgId, ids), eq(commute.techParkId, park.id)));
  const stats = await reviewStats(ids);

  const rows: Omit<SearchResult, "score" | "ratingLabel">[] = [];
  for (const p of pgs) {
    const cheapest = rooms
      .filter((r) => r.pgId === p.id && (!f.sharing || r.sharing === f.sharing))
      .sort((a, b) => a.rent - b.rent)[0];
    if (!cheapest || (f.maxRent && cheapest.rent > f.maxRent)) continue;
    const c = commutes.filter((x) => x.pgId === p.id);
    const am = c.find((x) => x.slot === "am"), pm = c.find((x) => x.slot === "pm");
    rows.push({
      id: p.id, name: p.name, address: p.address, gender: p.gender, lat: p.lat, lng: p.lng,
      rent: cheapest.rent, matchingSharing: cheapest.sharing,
      amMinutes: am?.minutes ?? null, pmMinutes: pm?.minutes ?? null,
      // The weakest source wins, so a card is never shown as traffic-based when one slot is a guess.
      commuteSource: c.find((x) => x.source !== "tomtom")?.source ?? c[0]?.source ?? null,
      verifiedAvg: stats.get(p.id)?.avg ?? null, reviewCount: stats.get(p.id)?.count ?? 0,
      onlineRating: p.onlineRating, onlineCount: p.onlineCount, verifiedAt: p.verifiedAt,
    });
  }
  const ranked = rankPgs(rows, f.maxRent);
  // Stable sorts keep the best-match order among ties.
  if (f.sort === "rent") ranked.sort((a, b) => a.rent - b.rent);
  if (f.sort === "commute") ranked.sort((a, b) => (a.amMinutes ?? Infinity) - (b.amMinutes ?? Infinity));
  return ranked;
}

export async function getPg(id: number) {
  const db = await getDb();
  const p = (await db.select().from(pg).where(eq(pg.id, id)))[0];
  if (!p) return null;
  const rooms = await db.select().from(room).where(eq(room.pgId, id)).orderBy(asc(room.sharing));
  const photoIds = (await db.select({ id: photo.id }).from(photo).where(eq(photo.pgId, id))).map((x) => x.id);
  const commutes = await db
    .select({ parkId: techPark.id, park: techPark.name, slot: commute.slot, minutes: commute.minutes, source: commute.source })
    .from(commute).innerJoin(techPark, eq(commute.techParkId, techPark.id))
    .where(and(eq(commute.pgId, id), eq(techPark.status, "live")));
  const reviews = await db
    .select({
      id: review.id, food: review.food, cleanliness: review.cleanliness, safety: review.safety,
      depositReturned: review.depositReturned, text: review.text, createdAt: review.createdAt, name: user.name,
    })
    .from(review).innerJoin(user, eq(review.userId, user.id))
    .where(and(eq(review.pgId, id), eq(review.status, "approved")))
    .orderBy(desc(review.createdAt));
  const avg = (k: "food" | "cleanliness" | "safety") =>
    reviews.length ? reviews.reduce((s, r) => s + r[k], 0) / reviews.length : null;
  return {
    pg: withoutPhone(p),
    rooms,
    photoIds,
    commutes,
    reviews: reviews.map(({ name, ...r }) => ({ ...r, author: name.split(" ")[0] || "Resident" })),
    averages: { food: avg("food"), cleanliness: avg("cleanliness"), safety: avg("safety"), count: reviews.length },
  };
}
export type PgDetail = NonNullable<Awaited<ReturnType<typeof getPg>>>;
