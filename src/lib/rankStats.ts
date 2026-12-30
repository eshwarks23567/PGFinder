import { asc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rankStat } from "@/db/schema";

const MAX = 50; // lists are short; anything beyond is junk

function check(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > MAX) throw new RangeError(`must be a whole number from 1 to ${MAX}`);
}

// ponytail: counts come from unauthenticated pings, so a script could inflate them; fine as a tuning aid, not for billing.
async function bump(positions: number[], column: "views" | "opens" | "contacts") {
  const db = await getDb();
  await db.insert(rankStat).values(positions.map((position) => ({ position, [column]: 1 })))
    .onConflictDoUpdate({ target: rankStat.position, set: { [column]: sql`${rankStat[column]} + 1` } });
}

/** A list of `count` cards was shown: positions 1..count each get a view. */
export async function recordViews(count: number) { check(count); await bump(Array.from({ length: count }, (_, i) => i + 1), "views"); }
export async function recordOpen(pos: number) { check(pos); await bump([pos], "opens"); }
export async function recordContact(pos: number) { check(pos); await bump([pos], "contacts"); }

export async function rankStats() {
  const db = await getDb();
  return db.select({ position: rankStat.position, views: rankStat.views, opens: rankStat.opens, contacts: rankStat.contacts })
    .from(rankStat).orderBy(asc(rankStat.position));
}
