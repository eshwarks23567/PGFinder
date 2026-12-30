import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { ResultsView } from "@/components/ResultsView";
import { WaitlistForm } from "@/components/WaitlistForm";
import { getDb } from "@/db";
import { visit } from "@/db/schema";
import { filtersSchema, getPark, searchPgs } from "@/lib/queries";

async function recordVisit() {
  const vid = (await cookies()).get("vid")?.value;
  if (!vid) return;
  const db = await getDb();
  await db.insert(visit).values({ day: new Date().toISOString().slice(0, 10), visitorId: vid }).onConflictDoNothing();
}

export default async function ParkPage({ params, searchParams }: PageProps<"/park/[id]">) {
  const park = await getPark(Number((await params).id) || 0);
  if (!park) notFound();
  const sp = await searchParams;
  const f = filtersSchema.parse(sp);
  const results = (await searchPgs(park.id, f)) ?? [];
  await recordVisit();
  return (
    <ResultsView
      title={`PGs near ${park.name}`} topbar={park.name} center={{ lat: park.lat, lng: park.lng, label: park.name }}
      results={results} f={f} mapView={sp.view === "map"} basePath={`/park/${park.id}`} rankPing
      // pos: the card's place in this list, counted when the PG is opened or contacted (lib/rankStats.ts).
      pgHref={(id, pos, listQs) => `/pg/${id}?park=${park.id}${pos ? `&pos=${pos}` : ""}${listQs ? `&list=${encodeURIComponent(listQs)}` : ""}`}
      empty={(
        <div className="stack">
          <h2>No verified PGs near {park.name} yet</h2>
          <p className="muted">Leave your email or number and we&apos;ll tell you when the first one is verified.</p>
          <WaitlistForm park={{ id: park.id, name: park.name }} />
          <p><Link href={`/list?park=${park.id}`}>Own a PG near here? List it</Link></p>
        </div>
      )}
    />
  );
}
