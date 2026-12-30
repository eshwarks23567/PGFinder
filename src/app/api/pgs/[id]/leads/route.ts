import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { lead, pg } from "@/db/schema";
import { normalizeIndianPhone } from "@/lib/phone";
import { recordContact } from "@/lib/rankStats";
import { hiddenListing } from "@/lib/queries";
import { ipHash, tooMany } from "@/lib/ratelimit";

// pos: the card's place in the list the PG was opened from, when it was.
const body = z.object({ channel: z.enum(["call", "whatsapp"]), pos: z.number().int().min(1).max(50).optional() });

export async function POST(req: Request, ctx: RouteContext<"/api/pgs/[id]/leads">) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "channel must be call or whatsapp; pos, if sent, a whole number from 1 to 50" }, { status: 400 });
  const db = await getDb();
  const p = (await db.select().from(pg).where(eq(pg.id, Number((await ctx.params).id) || 0)))[0];
  if (!p || hiddenListing(p)) return Response.json({ error: "Not found" }, { status: 404 });

  const hash = ipHash(req);
  if (await tooMany("lead", hash, 20, 10)) return Response.json({ error: "Too many requests. Try again in a few minutes." }, { status: 429 });

  const phone = p.phonePublic ? p.ownerPhone : normalizeIndianPhone(process.env.ADMIN_PHONE ?? "");
  if (!phone) return Response.json({ error: "Contact number not available yet." }, { status: 503 });
  await db.insert(lead).values({ pgId: p.id, channel: parsed.data.channel, ipHash: hash });
  if (parsed.data.pos) await recordContact(parsed.data.pos).catch(() => {}); // a statistic never blocks a contact

  const text = `Hi, I found ${p.name} on PG Finder. Is a bed available?`;
  const url = parsed.data.channel === "call" ? `tel:+${phone}` : `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  return Response.json({ url });
}
