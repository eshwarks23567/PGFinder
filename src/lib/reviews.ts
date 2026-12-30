import { and, count, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { pg, review, user } from "@/db/schema";

const score = z.coerce.number().int().min(1).max(5);
export const reviewInput = z.object({
  food: score,
  cleanliness: score,
  safety: score,
  depositReturned: z.boolean().nullable(),
  text: z.string().trim().min(20, "Write at least 20 characters.").max(2000, "Keep it under 2000 characters."),
  consent: z.literal(true, { error: "Tick the box to agree to how we use your review." }),
});
export type ReviewInput = z.infer<typeof reviewInput>;

const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const PROOF_MAX = 2 * 1024 * 1024;

export async function validateProof(file: File | null): Promise<{ mime: string; bytes: Uint8Array } | { error: string }> {
  if (!file || !PROOF_TYPES.includes(file.type)) return { error: "Upload a photo or PDF (JPG, PNG, WebP or PDF)." };
  if (file.size > PROOF_MAX) return { error: "Proof must be 2 MB or smaller." };
  return { mime: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
}

export async function submitReview(
  userId: string, pgId: number, input: ReviewInput, proof: { mime: string; bytes: Uint8Array },
): Promise<{ ok: true } | { error: string }> {
  const db = await getDb();
  const dup = await db.select({ id: review.id }).from(review).where(and(eq(review.pgId, pgId), eq(review.userId, userId)));
  if (dup.length) return { error: "You've already reviewed this PG." };
  const [{ n }] = await db.select({ n: count() }).from(review)
    .where(and(eq(review.userId, userId), gt(review.createdAt, new Date(Date.now() - 86_400_000))));
  if (n >= 3) return { error: "Too many reviews today. Try again tomorrow." };
  const { food, cleanliness, safety, depositReturned, text } = input;
  const fields = { food, cleanliness, safety, depositReturned, text };
  try {
    await db.insert(review).values({ ...fields, pgId, userId, proofMime: proof.mime, proof: proof.bytes });
  } catch (e) {
    if (String((e as { code?: string }).code ?? (e as { cause?: { code?: string } }).cause?.code) === "23505") {
      return { error: "You've already reviewed this PG." }; // lost a race with a double submit
    }
    throw e;
  }
  return { ok: true };
}

export async function moderateReview(id: number, decision: "approved" | "rejected"): Promise<void> {
  const db = await getDb();
  await db.update(review).set({ status: decision, proof: null, proofMime: null }).where(eq(review.id, id));
}

export async function deleteUserData(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete(review).where(eq(review.userId, userId));
  // Listings nobody has checked yet go with the account (rooms and photos cascade); verified ones stay, unlinked.
  await db.delete(pg).where(and(eq(pg.submittedBy, userId), isNull(pg.verifiedAt)));
  await db.delete(user).where(eq(user.id, userId));
}
