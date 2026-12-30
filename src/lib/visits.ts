import { cookies } from "next/headers";
import { getDb } from "@/db";
import { visit } from "@/db/schema";

/** Counts this browser once a day (anonymous "vid" cookie set by the proxy), for the admin visitor figures. */
export async function recordVisit() {
  const vid = (await cookies()).get("vid")?.value;
  if (!vid) return;
  const db = await getDb();
  await db.insert(visit).values({ day: new Date().toISOString().slice(0, 10), visitorId: vid }).onConflictDoNothing();
}
