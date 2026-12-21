import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { techPark, waitlist } from "@/db/schema";
import { normalizeIndianPhone } from "./phone";
import { tooMany } from "./ratelimit";

export async function joinWaitlist(
  input: { contact: string; techParkId: number; consent: true }, ipHash: string,
): Promise<{ ok: true } | { error: string }> {
  if (input.consent !== true) return { error: "Tick the box to agree to be contacted." };
  const raw = input.contact.trim();
  const contact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw.toLowerCase() : normalizeIndianPhone(raw);
  if (!contact) return { error: "Enter an email address or a 10-digit mobile number." };

  const db = await getDb();
  const [park] = await db.select().from(techPark).where(eq(techPark.id, input.techParkId));
  if (!park) return { error: "Unknown tech park." };
  if (park.status === "live") return { error: "That park is already live." };
  if (await tooMany("waitlist", ipHash, 5, 10)) return { error: "Too many sign-ups. Try again in a few minutes." };

  // Duplicate sign-ups succeed silently so the form never reveals who is already on the list.
  await db.insert(waitlist).values({ contact, techParkId: park.id, ipHash }).onConflictDoNothing();
  return { ok: true };
}
