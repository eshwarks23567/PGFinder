import Link from "next/link";
import { requireUser } from "@/auth";
import { ListingForm } from "@/components/ListingForm";
import { TopbarTitle } from "@/components/AppNav";
import { listParks } from "@/lib/queries";

export default async function ListPage({ searchParams }: PageProps<"/list">) {
  const park = Number((await searchParams).park) || 0;
  await requireUser(park ? `/list?park=${park}` : "/list");
  const parks = (await listParks()).map(({ id, name, cluster, lat, lng }) => ({ id, name, cluster, lat, lng }));
  return (
    <section className="hero stack">
      <TopbarTitle>List your PG</TopbarTitle>
      <h1>List your PG</h1>
      <p className="lede">Free. We check every listing with you before it appears, usually within a few days.</p>
      <ListingForm parks={parks} parkId={parks.some((p) => p.id === park) ? park : parks[0].id} />
      <p className="small muted">We only show your number if you tick the box. See the <Link href="/privacy">privacy notice</Link>.</p>
    </section>
  );
}
