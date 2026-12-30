import { and, count, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { pgFormValues, pgInput, savePg } from "./admin";

export const LISTING_LIMIT = 3;
const LABELS: Record<string, string> = {
  name: "Name", address: "Address", lat: "Latitude", lng: "Longitude", gender: "For", deposit: "Deposit",
  noticeDays: "Notice period", food: "Food", rules: "Rules", ownerPhone: "Mobile number", rooms: "Rooms",
};

/**
 * An owner's listing: validated like the admin form, saved unverified (hidden until checked), at most 3 a day per account.
 * Commute times are the caller's to start, after the response (they can take seconds per park).
 */
// ponytail: count-then-insert without a lock; parallel sends can pass 3. Fine against casual spam, add a unique slot if abused.
export async function submitListing(userId: string, fd: FormData): Promise<{ ok: true; name: string; id: number } | { error: string }> {
  // Owners can't set Google ratings; those are the admin's.
  const parsed = pgInput.safeParse({ ...pgFormValues(fd), onlineRating: "", onlineCount: "", onlineSummary: "" });
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${LABELS[String(i.path[0])] ?? "Form"}: ${i.message}` };
  }
  if (fd.get("confirm") !== "on") return { error: "Tick the box to confirm you own or manage this PG." };
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(pg)
    .where(and(eq(pg.submittedBy, userId), gt(pg.createdAt, new Date(Date.now() - 86_400_000))));
  if (n >= LISTING_LIMIT) return { error: `You've sent ${LISTING_LIMIT} listings today. Try again tomorrow.` };
  const id = await savePg(null, parsed.data, { source: "owner", submittedBy: userId });
  return { ok: true, name: parsed.data.name, id };
}
