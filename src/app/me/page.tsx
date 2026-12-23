import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { requireUser } from "@/auth";
import { getDb } from "@/db";
import { pg, review } from "@/db/schema";

const statusText = { pending: "Waiting for checking", approved: "Published", rejected: "Not published" } as const;

export default async function Me() {
  const u = await requireUser("/me");
  const db = await getDb();
  const mine = await db.select({ id: review.id, pgId: pg.id, pg: pg.name, status: review.status, createdAt: review.createdAt })
    .from(review).innerJoin(pg, eq(review.pgId, pg.id)).where(eq(review.userId, u.id)).orderBy(desc(review.createdAt));

  return (
    <section className="hero">
      <h1>My reviews</h1>
      <p className="lede">Reviews you&apos;ve written and whether they&apos;re published</p>
      {mine.length === 0 ? <p className="muted">You haven&apos;t written any reviews yet.</p> : (
        <table>
          <thead><tr><th>PG</th><th>Status</th></tr></thead>
          <tbody>
            {mine.map((r) => (
              <tr key={r.id}><td><Link href={`/pg/${r.pgId}`}>{r.pg}</Link></td><td>{statusText[r.status]}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
