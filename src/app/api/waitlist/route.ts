import { z } from "zod";
import { joinWaitlist } from "@/lib/waitlist";
import { ipHash } from "@/lib/ratelimit";

const body = z.object({ contact: z.string().max(200), techParkId: z.coerce.number().int(), consent: z.boolean() });

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter your contact and pick a park." }, { status: 400 });
  const r = await joinWaitlist({ ...parsed.data, consent: parsed.data.consent as true }, ipHash(req));
  if ("ok" in r) return Response.json(r);
  return Response.json(r, { status: r.error.startsWith("Too many") ? 429 : 400 });
}
