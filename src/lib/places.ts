import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { placeSearch } from "@/db/schema";

export type Place = { label: string; lat: number; lng: number };

const BOX = { south: 12.7, north: 13.3, west: 77.3, east: 77.9 }; // Bengaluru, as the PG form checks it
const DAY = 86_400_000;
const DOWN = "Place search isn't working right now. Try again, or pick a tech park.";

// Nominatim allows one request a second: each lookup waits its turn behind the last.
// ponytail: per server instance; several instances would need a shared queue. No daily cap: the spacing bounds it at ~86k a day.
let queue: Promise<unknown> = Promise.resolve();
const GAP_MS = 1100;
function spaced<T>(run: () => Promise<T>): Promise<T> {
  const turn = queue.then(run);
  queue = turn.catch(() => {}).then(() => new Promise((r) => setTimeout(r, GAP_MS)));
  return turn;
}

export const inBengaluru = (lat: number, lng: number) => lat >= BOX.south && lat <= BOX.north && lng >= BOX.west && lng <= BOX.east;

/**
 * Places in Bengaluru matching what someone typed, from OpenStreetMap's Nominatim: one request per search (never per
 * keystroke, which its usage policy forbids), answers cached for 30 days, failures not cached. Only the typed text is sent.
 */
export async function findPlaces(q: string, f: typeof fetch = fetch): Promise<Place[] | { error: string }> {
  const query = q.trim().toLowerCase().replace(/\s+/g, " ");
  if (query.length < 3) return { error: "Type at least 3 letters." };
  if (query.length > 100) return { error: "Type a shorter place name." };
  const db = await getDb();
  const [cached] = await db.select().from(placeSearch).where(eq(placeSearch.query, query));
  if (cached && Date.now() - cached.fetchedAt.getTime() < 30 * DAY) return cached.results;

  const url = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({
    q: query, format: "jsonv2", countrycodes: "in", bounded: "1", limit: "5",
    viewbox: `${BOX.west},${BOX.north},${BOX.east},${BOX.south}`,
  });
  let raw: { display_name: string; lat: string; lon: string }[];
  try {
    const res = await spaced(() => f(url, { headers: { "User-Agent": "PG-Finder/1.0" }, signal: AbortSignal.timeout(8000) }));
    if (!res.ok) return { error: DOWN };
    raw = await res.json();
  } catch {
    return { error: DOWN };
  }
  const results = raw
    .map((r) => ({ label: r.display_name.split(",").slice(0, 3).map((s) => s.trim()).join(", "), lat: Number(r.lat), lng: Number(r.lon) }))
    .filter((p) => inBengaluru(p.lat, p.lng));
  await db.insert(placeSearch).values({ query, results })
    .onConflictDoUpdate({ target: placeSearch.query, set: { results, fetchedAt: new Date() } });
  return results;
}
