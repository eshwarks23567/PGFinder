import { eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { callLead, techPark } from "@/db/schema";
import { estimateMinutes, haversineKm, PARK_RADIUS_KM } from "./commute";
import { normalizeIndianPhone } from "./phone";

export type CallLead = typeof callLead.$inferSelect;

const DOWN = "OpenStreetMap didn't answer. Try again in a minute.";
const BOX = "12.7,77.3,13.3,77.9";
const QUERY = `[out:json][timeout:60];
(
  nwr["name"~"(\\\\bPG\\\\b|P\\\\.G|Paying Guest|Co-?Living|Coliving|Hostel)",i](${BOX});
  nwr["tourism"="hostel"]["name"](${BOX});
  nwr["building"="dormitory"]["name"](${BOX});
  node["place"~"^(suburb|neighbourhood|quarter)$"]["name"](${BOX});
);
out center tags;`;
// Student and tourist hostels aren't PGs.
const NOT_PG = /college|universit|institut|school|medical|nursing|engineering|youth hostel|backpacker|zostel|\bgovt\b|government/i;
// Roads named after a PG ("Queenhills PG Road").
const STREET = /\b(road|rd|street|cross|main|lane)\.?\s*$/i;

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/** One Overpass request over Bengaluru; inserts new PGs and refreshes known ones, keeping their status. */
export async function refreshCallLeads(f: typeof fetch = fetch): Promise<{ added: number; updated: number } | { error: string }> {
  let elements: Element[];
  try {
    const res = await f("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: new URLSearchParams({ data: QUERY }),
      headers: { "User-Agent": "PG-Finder/1.0" },
      signal: AbortSignal.timeout(70_000),
    });
    if (!res.ok) return { error: DOWN };
    elements = (await res.json()).elements;
    if (!Array.isArray(elements)) return { error: DOWN };
  } catch {
    return { error: DOWN };
  }
  // Area names come back in the same request. A suburb ("HSR Layout") within 2.5 km names the area; otherwise the
  // nearest smaller neighbourhood does, since some well-known areas ("Electronics City Phase 1") aren't suburbs.
  const places = elements.filter((e) => e.tags?.place && e.lat !== undefined && e.lon !== undefined)
    .map((e) => ({ name: e.tags!.name, suburb: e.tags!.place === "suburb", lat: e.lat!, lng: e.lon! }));
  // ponytail: every PG against every place (a few hundred × a few hundred); fine at refresh time.
  const nearest = (at: { lat: number; lng: number }, list: typeof places) =>
    list.reduce<{ name: string; km: number }>((best, p) => {
      const km = haversineKm(p, at);
      return km < best.km ? { name: p.name, km } : best;
    }, { name: "", km: Infinity });
  const areaOf = (at: { lat: number; lng: number }) => {
    const suburb = nearest(at, places.filter((p) => p.suburb));
    return suburb.km <= 2.5 ? suburb.name : nearest(at, places).name;
  };
  const rows = new Map<string, typeof callLead.$inferInsert>();
  for (const e of elements) {
    const t = e.tags ?? {};
    if (t.place) continue;
    const name = t.name?.trim();
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (!name || NOT_PG.test(name) || STREET.test(name) || t.highway || lat === undefined || lng === undefined) continue;
    const address = t["addr:full"] ?? ["addr:housenumber", "addr:street", "addr:suburb", "addr:city", "addr:postcode"].map((k) => t[k]).filter(Boolean).join(", ");
    rows.set(`${e.type}/${e.id}`, { osmId: `${e.type}/${e.id}`, name, address, area: areaOf({ lat, lng }), lat, lng, phone: t.phone ?? t["contact:phone"] ?? null });
  }
  if (!rows.size) return { added: 0, updated: 0 };
  const db = await getDb();
  const ids = [...rows.keys()];
  const known = await db.select({ id: callLead.osmId }).from(callLead).where(inArray(callLead.osmId, ids));
  await db.insert(callLead).values([...rows.values()]).onConflictDoUpdate({
    target: callLead.osmId,
    set: { name: sql`excluded.name`, address: sql`excluded.address`, area: sql`excluded.area`, lat: sql`excluded.lat`, lng: sql`excluded.lng`, phone: sql`excluded.phone`, updatedAt: new Date() },
  });
  return { added: ids.length - known.length, updated: known.length };
}

// Exclusions re-applied on read so rows stored before a rule existed drop out too.
const maybePg = (name: string) => !NOT_PG.test(name) && !STREET.test(name);

// ponytail: distance in JS over every lead (a few hundred); move to SQL if the table reaches tens of thousands.
async function withinRadius(center: { lat: number; lng: number }, status: "new" | "skipped") {
  const db = await getDb();
  const leads = await db.select().from(callLead).where(eq(callLead.status, status));
  return leads.filter((l) => maybePg(l.name))
    .map((l) => ({ ...l, km: haversineKm(l, center) }))
    .filter((l) => l.km <= PARK_RADIUS_KM)
    .sort((a, b) => a.km - b.km);
}

/** Leads within the park radius, nearest first: the ones still to call, or the skipped ones. */
export async function leadsNear(parkId: number, o: { skipped?: boolean } = {}) {
  const db = await getDb();
  const [park] = await db.select().from(techPark).where(eq(techPark.id, parkId));
  return park ? withinRadius(park, o.skipped ? "skipped" : "new") : [];
}

// Public pages only list names that say what they are; "Women's Hostel" alone is often a campus or college building.
const SAYS_PG = /\bPG\b|\bP\.G\b|paying guest|co-?\s?living|colive/i;
/** The one rule for which OpenStreetMap names public pages, maps and counts show. */
const listedPublicly = (name: string) => maybePg(name) && SAYS_PG.test(name);

const FEMALE = /ladies|women|girls|\bfemale\b|\bwomen'?s\b/i;
const MALE = /\bgents\b|\bmen\b|\bmen'?s\b|\bboys\b|\bmale\b/i;

/** Who a PG takes, only when its own name says so ("for Ladies", "Gents PG"); null when it doesn't. */
export function nameGender(name: string): "male" | "female" | "any" | null {
  const f = FEMALE.test(name), m = MALE.test(name);
  return f && m ? "any" : f ? "female" : m ? "male" : null;
}

/** Real PGs not yet checked, for public pages: name, place and what the name says, never the phone or status.
 * With a gender filter, only PGs whose name says they take that gender; with km, only those that close. */
export async function unconfirmedNear(center: { lat: number; lng: number }, o: { gender?: "male" | "female"; km?: number } = {}, limit = Infinity) {
  return (await withinRadius(center, "new")).filter((l) => listedPublicly(l.name) && (!o.km || l.km <= o.km))
    .map(({ osmId, name, address, area, lat, lng, km }) =>
      ({ osmId, name, address, area, lat, lng, km, minutes: estimateMinutes({ lat, lng }, center), gender: nameGender(name) }))
    .filter((l) => !o.gender || l.gender === o.gender || l.gender === "any")
    .slice(0, limit);
}

/** Where each real PG the public pages list stands, for counting them per park. */
export async function publicLeadSpots() {
  const db = await getDb();
  const leads = await db.select({ name: callLead.name, area: callLead.area, lat: callLead.lat, lng: callLead.lng }).from(callLead).where(eq(callLead.status, "new"));
  return leads.filter((l) => listedPublicly(l.name));
}

export async function setLeadStatus(osmId: string, status: "skipped" | "new") {
  const db = await getDb();
  await db.update(callLead).set({ status, updatedAt: new Date() }).where(eq(callLead.osmId, osmId));
}

export async function markLeadAdded(osmId: string, pgId: number) {
  const db = await getDb();
  await db.update(callLead).set({ status: "added", pgId, updatedAt: new Date() }).where(eq(callLead.osmId, osmId));
}

/** The PG this lead was already added as, so it isn't added twice; null once that PG is deleted. */
export async function addedAs(osmId: string): Promise<number | null> {
  const l = await getLead(osmId);
  return l?.status === "added" ? l.pgId : null;
}

export async function getLead(osmId: string): Promise<CallLead | null> {
  const db = await getDb();
  const [l] = await db.select().from(callLead).where(eq(callLead.osmId, osmId));
  return l ?? null;
}

/**
 * First mobile in an OpenStreetMap phone tag ("a, b" or "a; b"). Bengaluru landlines (080 + 8 digits) have the
 * same digits as mobiles starting 80, so an 80 number counts only in the mobile grouping "80xxx xxxxx".
 */
export function leadMobile(phone: string | null): string | null {
  for (const part of (phone ?? "").split(/[,;/]/)) {
    const n = normalizeIndianPhone(part);
    if (n && (!n.startsWith("9180") || /80\d{3}[\s-]\d{5}/.test(part))) return n;
  }
  return null;
}

/** tel: link for the first number in an OpenStreetMap phone tag. */
export const leadTel = (phone: string) => `tel:${phone.split(/[,;/]/)[0].replace(/[^\d+]/g, "")}`;
