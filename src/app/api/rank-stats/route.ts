import { z } from "zod";
import { recordOpen, recordViews } from "@/lib/rankStats";

const n = z.number().int().min(1).max(50);
const body = z.discriminatedUnion("event", [
  z.object({ event: z.literal("view"), count: n }),
  z.object({ event: z.literal("open"), pos: n }),
]);

/** Pings from the park list (a view of n cards) and the PG page (opened from position pos). */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Expected { event: 'view', count } or { event: 'open', pos }, numbers 1–50" }, { status: 400 });
  if (parsed.data.event === "view") await recordViews(parsed.data.count);
  else await recordOpen(parsed.data.pos);
  return new Response(null, { status: 204 });
}
