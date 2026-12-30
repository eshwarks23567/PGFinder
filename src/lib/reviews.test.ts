import { beforeAll, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { pg, review, room, user } from "@/db/schema";
import { submitListing } from "./listings";
import { listingForm } from "./listings.fixture";
import { deleteUserData, moderateReview, reviewInput, submitReview, validateProof } from "./reviews";
import { isAdmin } from "./roles";

const input = reviewInput.parse({ food: 4, cleanliness: 3, safety: 5, depositReturned: null, text: "Clean rooms and decent food overall.", consent: true });
const proof = { mime: "image/png", bytes: new Uint8Array([1, 2, 3]) };
let pgIds: number[];

beforeAll(async () => {
  const db = await getDb();
  await seed(db);
  pgIds = (await db.select({ id: pg.id }).from(pg)).map((p) => p.id);
  await db.insert(user).values([
    { id: "t1@x.com", email: "t1@x.com", name: "Test One" },
    { id: "t2@x.com", email: "t2@x.com", name: "Test Two" },
    { id: "t3@x.com", email: "t3@x.com", name: "Test Three" },
  ]);
});

test("a valid review is stored as pending with its proof", async () => {
  expect(await submitReview("t1@x.com", pgIds[2], input, proof)).toEqual({ ok: true });
  const [r] = await (await getDb()).select().from(review).where(eq(review.userId, "t1@x.com"));
  expect(r.status).toBe("pending");
  expect(r.proof).not.toBeNull();
});

test("a second review of the same PG is refused", async () => {
  expect(await submitReview("t1@x.com", pgIds[2], input, proof)).toEqual({ error: "You've already reviewed this PG." });
  expect(await (await getDb()).select().from(review).where(eq(review.userId, "t1@x.com"))).toHaveLength(1);
});

test("a fourth review in one day is refused", async () => {
  for (const i of [3, 4, 5]) expect(await submitReview("t2@x.com", pgIds[i], input, proof)).toEqual({ ok: true });
  expect(await submitReview("t2@x.com", pgIds[6], input, proof)).toEqual({ error: "Too many reviews today. Try again tomorrow." });
});

test("review text must be 20 to 2000 characters and consent given", () => {
  expect(reviewInput.safeParse({ ...input, text: "short" }).success).toBe(false);
  expect(reviewInput.safeParse({ ...input, consent: false }).success).toBe(false);
  expect(reviewInput.safeParse({ ...input, food: 6 }).success).toBe(false);
});

test("proof must be an image or PDF of at most 2 MB", async () => {
  const typeErr = { error: "Upload a photo or PDF (JPG, PNG, WebP or PDF)." };
  expect(await validateProof(null)).toEqual(typeErr);
  expect(await validateProof(new File(["hi"], "a.txt", { type: "text/plain" }))).toEqual(typeErr);
  expect(await validateProof(new File([new Uint8Array(3 * 1024 * 1024)], "a.jpg", { type: "image/jpeg" })))
    .toEqual({ error: "Proof must be 2 MB or smaller." });
  const ok = await validateProof(new File([new Uint8Array(10)], "a.pdf", { type: "application/pdf" }));
  expect(ok).toMatchObject({ mime: "application/pdf" });
});

test("moderation sets status and deletes the proof", async () => {
  const db = await getDb();
  const [r] = await db.select().from(review).where(eq(review.userId, "t1@x.com"));
  await moderateReview(r.id, "approved");
  const [after] = await db.select().from(review).where(eq(review.id, r.id));
  expect(after.status).toBe("approved");
  expect(after.proof).toBeNull();
  expect(after.proofMime).toBeNull();
});

test("deleting my data removes my reviews and account", async () => {
  await submitReview("t3@x.com", pgIds[0], input, proof);
  await deleteUserData("t3@x.com");
  const db = await getDb();
  expect(await db.select().from(user).where(eq(user.id, "t3@x.com"))).toHaveLength(0);
  expect(await db.select().from(review).where(eq(review.userId, "t3@x.com"))).toHaveLength(0);
});

test("deleting your data removes your unverified listings and keeps verified ones", async () => {
  vi.stubEnv("TOMTOM_KEY", ""); vi.stubEnv("ORS_KEY", "");
  const db = await getDb();
  await db.insert(user).values({ id: "t4@x.com", email: "t4@x.com" });
  await submitListing("t4@x.com", listingForm({ name: "Waiting Listing" }));
  await submitListing("t4@x.com", listingForm({ name: "Checked Listing" }));
  await db.update(pg).set({ verifiedAt: new Date() }).where(eq(pg.name, "Checked Listing"));
  const [waiting] = await db.select().from(pg).where(eq(pg.name, "Waiting Listing"));
  await deleteUserData("t4@x.com");
  expect(await db.select().from(pg).where(eq(pg.name, "Waiting Listing"))).toHaveLength(0);
  expect(await db.select().from(room).where(eq(room.pgId, waiting.id))).toHaveLength(0);
  expect((await db.select().from(pg).where(eq(pg.name, "Checked Listing")))[0].submittedBy).toBeNull();
  vi.unstubAllEnvs();
});

test("admin emails are matched case-insensitively", () => {
  vi.stubEnv("ADMIN_EMAILS", "a@x.com, b@y.com");
  expect(isAdmin("A@x.com")).toBe(true);
  expect(isAdmin("c@z.com")).toBe(false);
  vi.unstubAllEnvs();
});
