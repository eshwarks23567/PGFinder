import { requireAdmin } from "@/auth";
import Link from "next/link";
import { pendingReviews } from "@/lib/admin";
import { moderateAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function ReviewQueue() {
  await requireAdmin();
  const queue = await pendingReviews();
  return (
    <>
      <h1>Review queue</h1>
      <p className="lede">Check that the proof shows this person stayed at this PG. Approving or rejecting deletes the proof file.</p>
      {queue.length === 0 && <p className="muted">Nothing waiting.</p>}
      {queue.map((r) => (
        <article className="review stack" key={r.id}>
          <h2 style={{ marginTop: 0 }}><Link href={`/pg/${r.pgId}`}>{r.pg}</Link></h2>
          <p className="small muted">{r.userId}, {r.createdAt.toLocaleDateString("en-IN")}</p>
          <div className="scores">
            <span>Food {r.food}/5</span><span>Cleanliness {r.cleanliness}/5</span><span>Safety {r.safety}/5</span>
            <span>Deposit returned: {r.depositReturned === null ? "Still living there" : r.depositReturned ? "Yes" : "No"}</span>
          </div>
          <p>{r.text}</p>
          {r.proofMime?.startsWith("image/")
            // eslint-disable-next-line @next/next/no-img-element -- private proof served from our admin-only route
            ? <img className="proof" src={`/api/admin/proof/${r.id}`} alt="Proof of stay" />
            : r.proofMime ? <a href={`/api/admin/proof/${r.id}`} target="_blank" rel="noopener">Open proof (PDF)</a>
            : <p className="muted">No proof file.</p>}
          <form action={moderateAction} className="row">
            <input type="hidden" name="reviewId" value={r.id} />
            <button className="btn" name="decision" value="approved" type="submit">Approve and publish</button>
            <button className="btn danger" name="decision" value="rejected" type="submit">Reject</button>
          </form>
        </article>
      ))}
    </>
  );
}
