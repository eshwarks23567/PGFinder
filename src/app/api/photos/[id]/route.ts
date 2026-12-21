import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { photo } from "@/db/schema";

export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const db = await getDb();
  const p = (await db.select().from(photo).where(eq(photo.id, Number((await ctx.params).id) || 0)))[0];
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(p.data), {
    headers: { "Content-Type": p.mime, "Cache-Control": "public, max-age=86400" },
  });
}
