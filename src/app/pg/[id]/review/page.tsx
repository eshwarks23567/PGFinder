import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/auth";
import { ReviewForm } from "@/components/ReviewForm";
import { getPg } from "@/lib/queries";

export default async function ReviewPage({ params }: PageProps<"/pg/[id]/review">) {
  const id = Number((await params).id) || 0;
  const d = await getPg(id);
  if (!d) notFound();
  await requireUser(`/pg/${id}/review`);
  return (
    <section className="hero stack">
      <h1>Review {d.pg.name}</h1>
      <p className="lede">Only residents can review. Upload something that shows you stayed here; we check it, delete it, then publish your review.</p>
      <ReviewForm pgId={id} />
      <p className="small"><Link href={`/pg/${id}`}>Back to {d.pg.name}</Link></p>
    </section>
  );
}
