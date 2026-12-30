import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { commute, pg, techPark } from "@/db/schema";

export type LatLng = { lat: number; lng: number };
export type Source = "tomtom" | "ors" | "estimate";

export const PARK_RADIUS_KM = 10;
const IST_MS = 5.5 * 3_600_000;
const DAY_MS = 86_400_000;

export function haversineKm(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Next Monday–Friday at hourIST:00 India time, strictly after `now`. */
export function nextWeekdayAt(hourIST: number, now = new Date()): Date {
  const ist = new Date(now.getTime() + IST_MS);
  let day = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  for (;;) {
    const at = day + hourIST * 3_600_000 - IST_MS;
    const dow = new Date(day).getUTCDay();
    if (at > now.getTime() && dow !== 0 && dow !== 6) return new Date(at);
    day += DAY_MS;
  }
}

async function tomtom(from: LatLng, to: LatLng, departAt: Date): Promise<number> {
  const url = `https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lng}:${to.lat},${to.lng}/json` +
    `?key=${process.env.TOMTOM_KEY}&departAt=${encodeURIComponent(departAt.toISOString())}&traffic=true&travelMode=car`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`TomTom ${res.status}`);
  return (await res.json()).routes[0].summary.travelTimeInSeconds / 60;
}

async function ors(from: LatLng, to: LatLng): Promise<number> {
  const res = await fetch("https://api.openrouteservice.org/v2/directions/driving-car", {
    method: "POST",
    headers: { Authorization: process.env.ORS_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ coordinates: [[from.lng, from.lat], [to.lng, to.lat]] }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`ORS ${res.status}`);
  return ((await res.json()).routes[0].summary.duration / 60) * 1.8; // free-flow time × Bengaluru peak factor
}

/** No traffic data: road distance taken as 1.4× the straight line, at 18 km/h (Bengaluru peak). */
export const estimateMinutes = (from: LatLng, to: LatLng) => Math.round(((haversineKm(from, to) * 1.4) / 18) * 60);

export async function travelMinutes(from: LatLng, to: LatLng, departAt: Date): Promise<{ minutes: number; source: Source }> {
  if (process.env.TOMTOM_KEY) {
    try { return { minutes: Math.round(await tomtom(from, to, departAt)), source: "tomtom" }; } catch (e) { console.warn(String(e)); }
  }
  if (process.env.ORS_KEY) {
    try { return { minutes: Math.round(await ors(from, to)), source: "ors" }; } catch (e) { console.warn(String(e)); }
  }
  return { minutes: estimateMinutes(from, to), source: "estimate" };
}

/** Computes missing or >30-day-old commute rows. Sequential on purpose: free-tier rate limits. */
export async function refreshCommutes(opts: { pgId?: number; force?: boolean } = {}): Promise<number> {
  const db = await getDb();
  const parks = await db.select().from(techPark);
  const pgs = opts.pgId ? await db.select().from(pg).where(eq(pg.id, opts.pgId)) : await db.select().from(pg);
  const rows = await db.select().from(commute);
  const key = (c: { pgId: number; techParkId: number; slot: string }) => `${c.pgId}:${c.techParkId}:${c.slot}`;
  const existing = new Set(rows.map(key));
  const fresh = new Set(rows.filter((c) => Date.now() - c.computedAt.getTime() < 30 * DAY_MS).map(key));
  const providerConfigured = Boolean(process.env.TOMTOM_KEY || process.env.ORS_KEY);
  let written = 0;
  for (const p of pgs) {
    for (const park of parks) {
      if (haversineKm(p, park) > PARK_RADIUS_KM) continue;
      for (const slot of ["am", "pm"] as const) {
        if (!opts.force && fresh.has(`${p.id}:${park.id}:${slot}`)) continue;
        const r = slot === "am"
          ? await travelMinutes(p, park, nextWeekdayAt(9))
          : await travelMinutes(park, p, nextWeekdayAt(18));
        // An estimate while a provider is configured means the provider failed: keep any real row, and
        // date a new estimate in the past so the next run retries it.
        const failed = providerConfigured && r.source === "estimate";
        if (failed && existing.has(`${p.id}:${park.id}:${slot}`)) continue;
        const computedAt = failed ? new Date(0) : new Date();
        await db.insert(commute)
          .values({ pgId: p.id, techParkId: park.id, slot, ...r, computedAt })
          .onConflictDoUpdate({
            target: [commute.pgId, commute.techParkId, commute.slot],
            set: { ...r, computedAt },
          });
        written++;
      }
    }
  }
  return written;
}
