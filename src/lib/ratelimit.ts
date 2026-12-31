import { createHash } from "node:crypto";
import { and, count, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { lead, waitlist } from "@/db/schema";

export function ipHash(req: Request): string {
  // A secret salt, or the hash of the ~4 billion IPv4 addresses could simply be computed and matched.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return createHash("sha256").update(`${process.env.IP_SALT || process.env.AUTH_SECRET || "dev-salt"}:${ip}`).digest("hex");
}

/** True when this caller already wrote `limit` rows to `table` in the last `minutes`. */
export async function tooMany(table: "lead" | "waitlist", hash: string, limit: number, minutes: number): Promise<boolean> {
  const t = table === "lead" ? { tbl: lead, at: lead.createdAt, ip: lead.ipHash } : { tbl: waitlist, at: waitlist.consentedAt, ip: waitlist.ipHash };
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(t.tbl)
    .where(and(eq(t.ip, hash), gt(t.at, new Date(Date.now() - minutes * 60_000))));
  return n >= limit;
}
