import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { googleEnabled, placeDetails } from "@/lib/google";

export async function GET(_req: Request, ctx: RouteContext<"/api/pgs/[id]/google-reviews">) {
  if (!googleEnabled()) return Response.json({ error: "Not available" }, { status: 404 });
  const db = await getDb();
  const p = (await db.select({ placeId: pg.googlePlaceId }).from(pg).where(eq(pg.id, Number((await ctx.params).id) || 0)))[0];
  if (!p?.placeId) return Response.json({ error: "Not available" }, { status: 404 });
  const details = await placeDetails(p.placeId);
  if (!details) return Response.json({ error: "Google reviews could not be loaded. Try again later." }, { status: 502 });
  return Response.json(details, { headers: { "Cache-Control": "no-store" } });
}
