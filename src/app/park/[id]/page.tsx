import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultsView } from "@/components/ResultsView";
import { unconfirmedNear } from "@/lib/callLeads";
import { WaitlistForm } from "@/components/WaitlistForm";
import { filtersSchema, getPark, searchPgs } from "@/lib/queries";
import { recordVisit } from "@/lib/visits";

export default async function ParkPage({ params, searchParams }: PageProps<"/park/[id]">) {
  const park = await getPark(Number((await params).id) || 0);
  if (!park) notFound();
  const sp = await searchParams;
  const f = filtersSchema.parse(sp);
  const results = (await searchPgs(park.id, f)) ?? [];
  const areaPgs = await unconfirmedNear(park, { gender: f.gender, km: f.km });
  await recordVisit();
  return (
    <ResultsView
      title={`PGs near ${park.name}`} topbar={park.name} center={{ lat: park.lat, lng: park.lng, label: park.name }}
      results={results} f={f} mapView={sp.view === "map"} basePath={`/park/${park.id}`} rankPing unconfirmed={areaPgs}
      // pos: the card's place in this list, counted when the PG is opened or contacted (lib/rankStats.ts).
      pgHref={(id, pos, listQs) => `/pg/${id}?park=${park.id}${pos ? `&pos=${pos}` : ""}${listQs ? `&list=${encodeURIComponent(listQs)}` : ""}`}
      empty={(
        <div className="stack">
          <h2>{areaPgs.length ? "None of these are verified yet" : `No verified PGs near ${park.name} yet`}</h2>
          <p className="muted">Leave your email or number and we&apos;ll tell you when the first one is verified.</p>
          <WaitlistForm park={{ id: park.id, name: park.name }} />
          <p><Link href={`/list?park=${park.id}`}>Own a PG near here? List it</Link></p>
        </div>
      )}
    />
  );
}
