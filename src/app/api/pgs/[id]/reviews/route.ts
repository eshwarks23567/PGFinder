import { eq } from "drizzle-orm";
import { currentUser } from "@/auth";
import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { reviewInput, submitReview, validateProof } from "@/lib/reviews";

export async function POST(req: Request, ctx: RouteContext<"/api/pgs/[id]/reviews">) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Sign in to write a review." }, { status: 401 });
  const pgId = Number((await ctx.params).id) || 0;
  const db = await getDb();
  if (!(await db.select({ id: pg.id }).from(pg).where(eq(pg.id, pgId))).length) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const fd = await req.formData().catch(() => null);
  if (!fd) return Response.json({ error: "Send the review as a form." }, { status: 400 });
  const dep = fd.get("depositReturned");
  const parsed = reviewInput.safeParse({
    food: fd.get("food"), cleanliness: fd.get("cleanliness"), safety: fd.get("safety"),
    depositReturned: dep === "yes" ? true : dep === "no" ? false : null,
    text: fd.get("text") ?? "", consent: fd.get("consent") === "on",
  });
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const file = fd.get("proof");
  const proof = await validateProof(file instanceof File ? file : null);
  if ("error" in proof) return Response.json(proof, { status: 400 });

  const result = await submitReview(u.id, pgId, parsed.data, proof);
  return "error" in result ? Response.json(result, { status: 400 }) : Response.json(result, { status: 201 });
}
