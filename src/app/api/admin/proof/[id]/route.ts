import { eq } from "drizzle-orm";
import { currentUser } from "@/auth";
import { getDb } from "@/db";
import { review } from "@/db/schema";
import { isAdmin } from "@/lib/roles";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const notFound = () => new Response("Not found", { status: 404 });
  if (!isAdmin((await currentUser())?.email)) return notFound();
  const db = await getDb();
  const r = (await db.select({ proof: review.proof, mime: review.proofMime }).from(review)
    .where(eq(review.id, Number((await ctx.params).id) || 0)))[0];
  if (!r?.proof || !r.mime) return notFound();
  return new Response(Buffer.from(r.proof), {
    headers: { "Content-Type": r.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
