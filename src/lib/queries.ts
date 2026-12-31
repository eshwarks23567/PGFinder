import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { commute, photo, pg, review, room, techPark, user } from "@/db/schema";
import { publicLeadSpots } from "./callLeads";
import { estimateMinutes, haversineKm, PARK_RADIUS_KM, type Source } from "./commute";
import { fromRent } from "./format";
import { rankPgs, type Candidate, type Priority, type Ranked } from "./rank";

export type Park = typeof techPark.$inferSelect;
export type Filters = { maxRent?: number; gender?: "male" | "female"; sharing?: 1 | 2 | 3 | 4; priority?: Priority; km?: number };

const opt = <T extends z.ZodTypeAny>(s: T) => s.optional().catch(undefined);
export const filtersSchema = z
  .object({
    max_rent: opt(z.coerce.number().int().positive()),
    gender: opt(z.enum(["male", "female"])),
    sharing: opt(z.coerce.number().int().min(1).max(4)),
    priority: opt(z.enum(["commute", "price", "food", "safety"])),
    km: opt(z.coerce.number().refine((n) => [1, 2, 5].includes(n))), // the distance chips
    sort: opt(z.enum(["commute", "rent"])), // links from before priorities replaced the Sort row
  })
  .transform(({ max_rent, sort, priority, ...f }) =>
    ({ ...f, maxRent: max_rent, priority: priority ?? (sort === "rent" ? "price" : sort) }) as Filters);

type PublicPg = Omit<typeof pg.$inferSelect, "ownerPhone" | "submittedBy" | "source">;
// The owner's phone and the lister's account (an email) never leave the server.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropping the fields is the point
const publicFields = ({ ownerPhone: _p, submittedBy: _s, source: _o, ...rest }: typeof pg.$inferSelect): PublicPg => rest;

/** An owner's listing nobody has checked is hidden from everyone but the admin; admin drafts stay reachable by link (QR posters). */
export const hiddenListing = (p: { source: string; verifiedAt: Date | null }) => p.source === "owner" && p.verifiedAt === null;

export type SearchResult = Ranked<Candidate> & {
  name: string;
  address: string;
  gender: "male" | "female" | "any";
  commuteSource: Source | null;
  matchingSharing: number;
  lat: number;
  lng: number;
  distanceKm: number; // straight-line km to the park or place searched
};

/** All parks by name. pgCount = PGs in range the park page lists: verified ones plus real ones from OpenStreetMap. */
export async function listParks(): Promise<(Park & { pgCount: number })[]> {
  const db = await getDb();
  const parks = await db.select().from(techPark).orderBy(asc(techPark.name));
  const pgs = [...await db.select({ lat: pg.lat, lng: pg.lng }).from(pg).where(isNotNull(pg.verifiedAt)), ...await publicLeadSpots()];
  const withCount = parks.map((p) => ({ ...p, pgCount: pgs.filter((x) => haversineKm(x, p) <= PARK_RADIUS_KM).length }));
  return withCount;
}

/** Price pins for the home map: verified PGs near any park, each with its cheapest room. */
export async function homePins(): Promise<{ id: number; name: string; lat: number; lng: number; rent: number }[]> {
  const db = await getDb();
  const parks = await db.select().from(techPark);
  const pgs = (await db.select({ id: pg.id, name: pg.name, lat: pg.lat, lng: pg.lng }).from(pg).where(isNotNull(pg.verifiedAt)))
    .filter((p) => parks.some((park) => haversineKm(p, park) <= PARK_RADIUS_KM));
  if (!pgs.length) return [];
  const rooms = await db.select({ pgId: room.pgId, rent: room.rent, vacancies: room.vacancies }).from(room).where(inArray(room.pgId, pgs.map((p) => p.id)));
  return pgs.flatMap((p) => {
    const rent = fromRent(rooms.filter((r) => r.pgId === p.id));
    return rent === null ? [] : [{ ...p, rent }];
  });
}

export async function getPark(id: number): Promise<Park | null> {
  const db = await getDb();
  return (await db.select().from(techPark).where(eq(techPark.id, id)))[0] ?? null;
}

async function reviewStats(pgIds: number[]) {
  if (!pgIds.length) return new Map<number, { avg: number; food: number; safety: number; count: number }>();
  const db = await getDb();
  const rows = await db.select().from(review)
    .where(and(inArray(review.pgId, pgIds), eq(review.status, "approved")));
  const acc = new Map<number, { sum: number; food: number; safety: number; count: number }>();
  for (const r of rows) {
    const a = acc.get(r.pgId) ?? { sum: 0, food: 0, safety: 0, count: 0 };
    a.sum += (r.food + r.cleanliness + r.safety) / 3;
    a.food += r.food;
    a.safety += r.safety;
    a.count++;
    acc.set(r.pgId, a);
  }
  return new Map([...acc].map(([id, a]) => [id, { avg: a.sum / a.count, food: a.food / a.count, safety: a.safety / a.count, count: a.count }]));
}

const median = (xs: number[]) => {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** null when the park is unknown. */
export async function searchPgs(parkId: number, f: Filters): Promise<SearchResult[] | null> {
  const park = await getPark(parkId);
  return park ? searchAround({ lat: park.lat, lng: park.lng, parkId: park.id }, f) : null;
}

/**
 * Verified PGs within 10 km of a point, ranked. With parkId, commutes come from the stored (traffic-based) rows;
 * without, they are estimated from distance. near: rank for living near the point rather than commuting to it.
 */
// ponytail: loads all PGs and filters in JS; fine for a few thousand PGs, move filters into SQL beyond that.
export async function searchAround(center: { lat: number; lng: number; parkId?: number }, f: Filters, o: { near?: boolean } = {}): Promise<SearchResult[]> {
  const park = center;
  const db = await getDb();

  // Spec anti-goal: no listing without a last-verified date. Unverified PGs stay reachable by link (QR posters).
  const inRange = (await db.select().from(pg)).filter((p) => p.verifiedAt !== null && haversineKm(p, park) <= PARK_RADIUS_KM);
  if (!inRange.length) return [];
  const allRooms = await db.select().from(room).where(inArray(room.pgId, inRange.map((p) => p.id)));
  // "Typical rent here", for scoring without a budget: the median of each PG's cheapest free bed, whatever the filters.
  const medianRent = median(inRange.flatMap((p) => {
    const free = allRooms.filter((r) => r.pgId === p.id && r.vacancies > 0).map((r) => r.rent);
    return free.length ? [Math.min(...free)] : [];
  }));
  const pgs = inRange.filter((p) => (!f.gender || p.gender === f.gender || p.gender === "any") && (!f.km || haversineKm(p, park) <= f.km));
  const ids = pgs.map((p) => p.id);
  if (!ids.length) return [];
  const rooms = allRooms.filter((r) => ids.includes(r.pgId));
  const stored = center.parkId === undefined ? [] : await db.select().from(commute)
    .where(and(inArray(commute.pgId, ids), eq(commute.techParkId, center.parkId)));
  const commutes = center.parkId !== undefined ? stored : pgs.flatMap((p) => [
    { pgId: p.id, slot: "am" as const, minutes: estimateMinutes(p, center), source: "estimate" as const },
    { pgId: p.id, slot: "pm" as const, minutes: estimateMinutes(center, p), source: "estimate" as const },
  ]);
  const stats = await reviewStats(ids);

  const rows: Omit<SearchResult, "score" | "ratingLabel" | "tags">[] = [];
  for (const p of pgs) {
    const matching = rooms.filter((r) => r.pgId === p.id && (!f.sharing || r.sharing === f.sharing) && (!f.maxRent || r.rent <= f.maxRent))
      .sort((a, b) => a.rent - b.rent);
    // Only free beds set the price; a PG with none left still shows, marked full, priced from its cheapest matching room.
    const cheapest = matching.find((r) => r.vacancies > 0) ?? matching[0];
    if (!cheapest) continue;
    const s = stats.get(p.id);
    const c = commutes.filter((x) => x.pgId === p.id);
    const am = c.find((x) => x.slot === "am"), pm = c.find((x) => x.slot === "pm");
    rows.push({
      id: p.id, name: p.name, address: p.address, gender: p.gender, lat: p.lat, lng: p.lng,
      rent: cheapest.rent, matchingSharing: cheapest.sharing,
      amMinutes: am?.minutes ?? null, pmMinutes: pm?.minutes ?? null,
      // The weakest source wins, so a card is never shown as traffic-based when one slot is a guess.
      commuteSource: c.find((x) => x.source !== "tomtom")?.source ?? c[0]?.source ?? null,
      verifiedAvg: s?.avg ?? null, reviewCount: s?.count ?? 0, foodAvg: s?.food ?? null, safetyAvg: s?.safety ?? null,
      onlineRating: p.onlineRating, onlineCount: p.onlineCount, verifiedAt: p.verifiedAt, full: cheapest.vacancies === 0,
      distanceKm: haversineKm(p, center),
    });
  }
  return rankPgs(rows, { maxRent: f.maxRent, medianRent, priority: f.priority, near: o.near });
}

export async function getPg(id: number, o: { admin?: boolean } = {}) {
  const db = await getDb();
  const p = (await db.select().from(pg).where(eq(pg.id, id)))[0];
  if (!p || (hiddenListing(p) && !o.admin)) return null;
  const rooms = await db.select().from(room).where(eq(room.pgId, id)).orderBy(asc(room.sharing));
  const photoIds = (await db.select({ id: photo.id }).from(photo).where(eq(photo.pgId, id))).map((x) => x.id);
  const commutes = await db
    .select({ parkId: techPark.id, park: techPark.name, slot: commute.slot, minutes: commute.minutes, source: commute.source })
    .from(commute).innerJoin(techPark, eq(commute.techParkId, techPark.id))
    .where(eq(commute.pgId, id));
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
    pg: publicFields(p),
    rooms,
    photoIds,
    commutes,
    reviews: reviews.map(({ name, ...r }) => ({ ...r, author: name.split(" ")[0] || "Resident" })),
    averages: { food: avg("food"), cleanliness: avg("cleanliness"), safety: avg("safety"), count: reviews.length },
  };
}
export type PgDetail = NonNullable<Awaited<ReturnType<typeof getPg>>>;
