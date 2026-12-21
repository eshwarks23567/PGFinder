import { getPg } from "@/lib/queries";

export async function GET(_req: Request, ctx: RouteContext<"/api/pgs/[id]">) {
  const pg = await getPg(Number((await ctx.params).id) || 0);
  return pg ? Response.json(pg) : Response.json({ error: "Not found" }, { status: 404 });
}
