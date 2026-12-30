import Link from "next/link";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { DesktopMap } from "@/components/DesktopMap";
import { Headline } from "@/components/Headline";
import { Meter } from "@/components/Meter";
import { PageTransition } from "@/components/PageTransition";
import { PgMap } from "@/components/PgMap";
import { RankPing } from "@/components/RankPing";
import { RevealItem } from "@/components/Reveal";
import { TopbarTitle } from "@/components/AppNav";
import { getDb } from "@/db";
import { visit } from "@/db/schema";
import { toggleParam } from "@/lib/chips";
import { PARK_RADIUS_KM } from "@/lib/commute";
import { genderText, ratingText, rupees, shortRupees, verifiedText } from "@/lib/format";
import { filtersSchema, getPark, searchPgs } from "@/lib/queries";

async function recordVisit() {
  const vid = (await cookies()).get("vid")?.value;
  if (!vid) return;
  const db = await getDb();
  await db.insert(visit).values({ day: new Date().toISOString().slice(0, 10), visitorId: vid }).onConflictDoNothing();
}

const BUDGETS = [8000, 10000, 12000];
const FILTER_CHIPS = [
  ...BUDGETS.map((b) => ({ key: "max_rent", value: String(b), label: `Under ₹${b / 1000}k` })),
  { key: "gender", value: "female", label: "Women" },
  { key: "gender", value: "male", label: "Men" },
  { key: "sharing", value: "1", label: "Single room" },
  { key: "sharing", value: "2", label: "2 sharing" },
];
// Chip and sort taps carry the "filter" type: cards fade in and out and slide to their new place; the page itself stays put.
const ON_FILTER = { filter: "auto", default: "none" };
// "What matters most" re-weighs the score (lib/rank.ts) rather than sorting strictly.
const PRIORITY_CHIPS = [
  { value: "", label: "Balanced" },
  { value: "commute", label: "Commute" },
  { value: "price", label: "Price" },
  { value: "food", label: "Food" },
  { value: "safety", label: "Safety" },
];

export default async function ParkPage({ params, searchParams }: PageProps<"/park/[id]">) {
  const park = await getPark(Number((await params).id) || 0);
  if (!park) notFound();
  // A coming-soon park (reached by an old or edited link) gets a way forward instead of a 404.
  if (park.status !== "live") return (
    <PageTransition>
      <TopbarTitle>{park.name}</TopbarTitle>
      <section className="hero">
        <h1>PGs near {park.name} are coming soon</h1>
        <p className="lede">We&apos;re starting with Electronic City. Join the waitlist and we&apos;ll email you when {park.name} is ready.</p>
        <p><Link className="btn" href="/#waitlist" transitionTypes={["nav-back"]}>Join the waitlist</Link></p>
      </section>
    </PageTransition>
  );
  const sp = await searchParams;
  const f = filtersSchema.parse(sp);
  const mapView = sp.view === "map";
  const results = (await searchPgs(park.id, f)) ?? [];
  await recordVisit();

  // The current choices as URL values, built from the parsed filters so junk params never travel on.
  const current = { view: mapView ? "map" : undefined, max_rent: f.maxRent?.toString(), gender: f.gender, sharing: f.sharing?.toString(), priority: f.priority };
  const href = (key: string, value: string) => `/park/${park.id}${toggleParam(current, key, value)}`;
  // Priorities act like radio buttons: tapping the selected one keeps it.
  const priorityHref = (value: string) => `/park/${park.id}${toggleParam({ ...current, priority: undefined }, "priority", value)}`;
  // The list's own filters ride along to the PG page so its back button returns to this exact list.
  const listQs = toggleParam(current, "view", "").slice(1);
  // pos: the card's place in this list, counted when the PG is opened or contacted (lib/rankStats.ts).
  const pgHref = (id: number, pos?: number) => `/pg/${id}?park=${park.id}${pos ? `&pos=${pos}` : ""}${listQs ? `&list=${encodeURIComponent(listQs)}` : ""}`;
  const filtered = f.maxRent !== undefined || f.gender !== undefined || f.sharing !== undefined;
  // Open "More filters" when it holds a choice no chip shows.
  const customChoice = (f.maxRent !== undefined && !BUDGETS.includes(f.maxRent)) || (f.sharing ?? 0) > 2;
  const sources = results.flatMap((r) => r.commuteSource ?? []);
  // Said once above the list when every time is a guess; per row only when guesses sit among traffic-based times.
  const allEstimated = sources.length > 0 && sources.every((s) => s !== "tomtom");

  const pins = results.map((r) => ({
    lat: r.lat, lng: r.lng, label: r.name, price: shortRupees(r.rent), href: pgHref(r.id),
    detail: `${r.amMinutes !== null ? `${r.amMinutes} min at 9 am · ` : ""}${rupees(r.rent)} a month`,
  }));
  const parkPoint = { lat: park.lat, lng: park.lng, label: park.name };

  return (
    <PageTransition>
    <TopbarTitle>{park.name}</TopbarTitle>
    <div className="park-split">
    <div className="park-main">
      <section className="hero">
        <Headline text={`PGs near ${park.name}`} />
        <nav className="chips" aria-label="Filters">
          {FILTER_CHIPS.map((c) => (
            <Link key={c.label} className="chip" href={href(c.key, c.value)} scroll={false} transitionTypes={["filter"]}
              aria-current={current[c.key as keyof typeof current] === c.value ? "true" : undefined}>
              {c.label}
            </Link>
          ))}
        </nav>
        <details className="more" open={customChoice}>
          <summary>More filters</summary>
          <form className="filters" method="get">
            {f.priority && <input type="hidden" name="priority" value={f.priority} />}
            {mapView && <input type="hidden" name="view" value="map" />}
            <label className="budget">
              Monthly budget (₹)
              <input name="max_rent" type="number" inputMode="numeric" min={1000} step={500} placeholder="e.g. 9000" defaultValue={f.maxRent ?? ""} />
            </label>
            <label className="for">
              For
              <select name="gender" defaultValue={f.gender ?? ""}>
                <option value="">Anyone</option>
                <option value="male">Men</option>
                <option value="female">Women</option>
              </select>
            </label>
            <label className="sharing">
              Sharing
              <select name="sharing" defaultValue={f.sharing ?? ""}>
                <option value="">Any</option>
                <option value="1">Single room</option>
                <option value="2">2 sharing</option>
                <option value="3">3 sharing</option>
                <option value="4">4 sharing</option>
              </select>
            </label>
            <button className="btn" type="submit">Show PGs</button>
          </form>
        </details>
      </section>

      {results.length === 0 ? (
        <div className="empty">
          {filtered ? (
            <>
              <h2>No PGs match these filters</h2>
              <p className="muted">Try a higher budget or any sharing.</p>
              <Link href={`/park/${park.id}`}>Clear filters</Link>
            </>
          ) : <h2>No verified PGs near this park yet</h2>}
        </div>
      ) : (
        <>
          <div className="list-head">
            <p className="list-note">
              {results.length} {results.length === 1 ? "PG" : "PGs"} within {PARK_RADIUS_KM} km
              {allEstimated && <>. Commute times are estimates from distance until live traffic data is connected</>}
            </p>
            {!mapView && (
              <nav className="chips sort" aria-labelledby="priority-label">
                <span id="priority-label" className="chips-label">What matters most</span>
                {PRIORITY_CHIPS.map((c) => (
                  <Link key={c.label} className="chip" href={priorityHref(c.value)} scroll={false} transitionTypes={["filter"]}
                    aria-current={(f.priority ?? "") === c.value ? "true" : undefined}>
                    {c.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>

          {mapView ? (
            <PgMap tall park={parkPoint} pins={pins} />
          ) : (
            <ol className="results">
              <RankPing event="view" n={Math.min(results.length, 50)} k={listQs} />
              {results.map((r, i) => (
                <ViewTransition key={r.id} enter={ON_FILTER} exit={ON_FILTER} update={ON_FILTER} default="none">
                <RevealItem style={{ "--i": i } as React.CSSProperties}>
                  <Link className="result" href={pgHref(r.id, i + 1)} transitionTypes={["nav-forward"]}>
                    {/* Same names on the PG page: the meter and name morph into its header. */}
                    <ViewTransition name={`meter-${r.id}`} share="morph" default="none"><Meter minutes={r.amMinutes} /></ViewTransition>
                    <div>
                      <div className="result-top">
                        <ViewTransition name={`pg-name-${r.id}`} share="morph" default="none"><h3>{r.name}</h3></ViewTransition>
                        {r.ratingLabel.value !== null && (
                          <span className="stars">
                            <span aria-hidden="true">{r.ratingLabel.value.toFixed(1)}★{r.ratingLabel.kind === "google" && " Google"}</span>
                            <span className="sr-only">{ratingText(r.ratingLabel, r.reviewCount, r.onlineCount)}</span>
                          </span>
                        )}
                      </div>
                      <p className="muted small">{r.address}</p>
                      <p><span className="rent">{rupees(r.rent)}</span> a month · {r.matchingSharing === 1 ? "single room" : `${r.matchingSharing} sharing`}</p>
                      {(r.pmMinutes !== null || (!allEstimated && r.commuteSource && r.commuteSource !== "tomtom")) && (
                        <p className="small">
                          {r.pmMinutes !== null && <>{r.pmMinutes} min back at 6 pm</>}
                          {!allEstimated && r.commuteSource && r.commuteSource !== "tomtom" && <> <span className="tag">estimated</span></>}
                        </p>
                      )}
                      <p className="small muted">{genderText[r.gender]}. {verifiedText(r.verifiedAt)}</p>
                      {(r.full || r.tags.length > 0) && (
                        <p className="rank-tags">
                          {r.full && <span className="tag-full">Full right now</span>}
                          {r.tags.map((t) => <span key={t} className="tag-best">{t}</span>)}
                        </p>
                      )}
                    </div>
                  </Link>
                </RevealItem>
                </ViewTransition>
              ))}
            </ol>
          )}
          <Link className="view-toggle no-print" href={href("view", mapView ? "" : "map")} scroll={false}>
            {mapView ? "List" : "Map"}
          </Link>
        </>
      )}
    </div>
    {!mapView && results.length > 0 && <DesktopMap park={parkPoint} pins={pins} />}
    </div>
    </PageTransition>
  );
}
