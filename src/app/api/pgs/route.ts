import { filtersSchema, searchPgs } from "@/lib/queries";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const park = Number(q.get("park"));
  if (!Number.isInteger(park) || park <= 0) return Response.json({ error: "park is required" }, { status: 400 });
  const results = await searchPgs(park, filtersSchema.parse(Object.fromEntries(q)));
  if (!results) return Response.json({ error: "Unknown or coming-soon park" }, { status: 404 });
  return Response.json(results);
}
