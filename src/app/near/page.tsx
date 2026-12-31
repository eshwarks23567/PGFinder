import Link from "next/link";
import { PageTransition } from "@/components/PageTransition";
import { PlaceSearch } from "@/components/PlaceSearch";
import { ResultsView } from "@/components/ResultsView";
import { unconfirmedNear } from "@/lib/callLeads";
import { TopbarTitle } from "@/components/AppNav";
import { toggleParam } from "@/lib/chips";
import { findPlaces, inBengaluru, type Place } from "@/lib/places";
import { filtersSchema, searchAround } from "@/lib/queries";
import { recordVisit } from "@/lib/visits";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

function Message({ q, title, children }: { q: string; title: string; children?: React.ReactNode }) {
  return (
    <PageTransition>
      <TopbarTitle>Search</TopbarTitle>
      <section className="hero stack">
        <h1>{title}</h1>
        {children}
        <PlaceSearch q={q} />
        <p className="small"><Link href="/">Or pick a tech park</Link></p>
      </section>
    </PageTransition>
  );
}

export default async function NearPage({ searchParams }: PageProps<"/near">) {
  const sp = await searchParams;
  const q = one(sp.q);
  const live = one(sp.mode) === "live";
  const lat = Number(one(sp.lat)), lng = Number(one(sp.lng));
  // Coordinates come from our own links, but a URL can be edited: anything outside Bengaluru counts as absent.
  let place: Place | null = one(sp.lat) && one(sp.lng) && inBengaluru(lat, lng) ? { lat, lng, label: one(sp.label) || q || "this place" } : null;

  if (!place) {
    if (!q) return <Message q="" title="Search any place in Bengaluru" />;
    const found = await findPlaces(q);
    if ("error" in found) return <Message q={q} title={found.error} />;
    if (found.length === 0) return <Message q={q} title={`We couldn't find ${q} in Bengaluru.`}><p className="lede">Try a nearby landmark or area.</p></Message>;
    if (found.length > 1) {
      return (
        <Message q={q} title={`Which ${q}?`}>
          <ul className="place-choices">
            {found.map((p) => (
              <li key={`${p.lat},${p.lng}`}>
                <Link href={`/near${toggleParam({ q, lat: String(p.lat), lng: String(p.lng), label: p.label, mode: live ? "live" : undefined }, "", "")}`}>{p.label}</Link>
              </li>
            ))}
          </ul>
        </Message>
      );
    }
    place = found[0];
  }

  const f = filtersSchema.parse(sp);
  if (live && f.priority === "commute") f.priority = undefined; // no commute to weigh when living near the place
  const results = await searchAround(place, f, { near: live });
  const areaPgs = await unconfirmedNear(place, { gender: f.gender, km: f.km });
  await recordVisit();
  const fixed = { q: q || undefined, lat: String(place.lat), lng: String(place.lng), label: place.label, mode: live ? "live" : undefined };
  const filters = { max_rent: f.maxRent?.toString(), gender: f.gender, sharing: f.sharing?.toString(), priority: f.priority, km: f.km?.toString() };
  const modeHref = (mode: string) => `/near${toggleParam({ ...fixed, ...filters, mode: undefined, priority: mode && f.priority === "commute" ? undefined : f.priority }, "mode", mode)}`;
  const short = place.label.split(",")[0];

  return (
    <ResultsView
      title={`PGs near ${short}`} topbar={short} center={{ ...place, label: place.label }} results={results} f={f}
      mapView={sp.view === "map"} basePath="/near" fixed={fixed} rankPing={false} live={live} unconfirmed={areaPgs}
      estimateNote="Commute times are estimates from distance"
      pgHref={(id, _pos, listQs) => `/pg/${id}?near=${encodeURIComponent(listQs)}`}
      modeChips={(
        <nav className="chips mode" aria-label="Ranking">
          <Link className="chip" href={modeHref("")} scroll={false} transitionTypes={["filter"]} aria-current={!live ? "true" : undefined}>Commute here</Link>
          <Link className="chip" href={modeHref("live")} scroll={false} transitionTypes={["filter"]} aria-current={live ? "true" : undefined}>Live near here</Link>
        </nav>
      )}
      empty={(
        <div className="stack">
          <h2>{areaPgs.length ? "None of these are verified yet" : `No verified PGs near ${short} yet`}</h2>
          <p><Link href="/list">Own a PG near here? List it</Link></p>
          <PlaceSearch />
        </div>
      )}
    />
  );
}
