import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { requireUser, signOut } from "@/auth";
import { getDb } from "@/db";
import { pg, review } from "@/db/schema";
import { deleteUserData } from "@/lib/reviews";

const statusText = { pending: "Waiting for checking", approved: "Published", rejected: "Not published" } as const;

export default async function Me() {
  const u = await requireUser("/me");
  const db = await getDb();
  const mine = await db.select({ id: review.id, pgId: pg.id, pg: pg.name, status: review.status, createdAt: review.createdAt })
    .from(review).innerJoin(pg, eq(review.pgId, pg.id)).where(eq(review.userId, u.id)).orderBy(desc(review.createdAt));

  return (
    <section className="hero">
      <h1>My reviews</h1>
      <p className="lede">Signed in as {u.email}</p>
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
      <h2>Your data</h2>
      <p className="small">Deleting your data removes your account and every review you wrote, published or not. This can&apos;t be undone.</p>
      <div className="row">
        <form action={async () => { "use server"; await deleteUserData(u.id); await signOut({ redirectTo: "/" }); }}>
          <button className="btn danger" type="submit">Delete my data</button>
        </form>
        <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
          <button className="btn secondary" type="submit">Sign out</button>
        </form>
      </div>
    </section>
  );
}
