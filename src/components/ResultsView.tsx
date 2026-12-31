import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { DesktopMap } from "@/components/DesktopMap";
import { Headline } from "@/components/Headline";
import { Meter } from "@/components/Meter";
import { PageTransition } from "@/components/PageTransition";
import { PgMap } from "@/components/PgMap";
import { RankPing } from "@/components/RankPing";
import { RevealItem } from "@/components/Reveal";
import { TopbarTitle } from "@/components/AppNav";
import { toggleParam } from "@/lib/chips";
import { PARK_RADIUS_KM } from "@/lib/commute";
import { genderText, mapsSearch, ratingText, rupees, shortRupees, verifiedText } from "@/lib/format";
import type { Filters, SearchResult } from "@/lib/queries";

const BUDGETS = [8000, 10000, 12000];
// One scrolling row: distance, gender, price, sharing.
const FILTER_CHIPS = [
  ...[1, 2, 5].map((k) => ({ key: "km", value: String(k), label: `Within ${k} km` })),
  { key: "gender", value: "female", label: "Women" },
  { key: "gender", value: "male", label: "Men" },
  ...BUDGETS.map((b) => ({ key: "max_rent", value: String(b), label: `Under ₹${b / 1000}k` })),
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

/**
 * A ranked list of PGs around a park or a searched place: filter chips, priorities, list or map, cards.
 * fixed: query values every link and the filter form must keep (a place search's q, lat, lng, label, mode).
 * live: ranked for living near the place, so cards show distance instead of commute.
 * unconfirmed: real PGs from OpenStreetMap nobody has checked, grouped by neighbourhood, with no rent or rooms.
 */
export function ResultsView({
  title, topbar, center, results, f, mapView, basePath, fixed = {}, pgHref, empty, rankPing, live = false, modeChips, unconfirmed = [],
  estimateNote = "Commute times are estimates from distance until live traffic data is connected",
}: {
  title: string; topbar: string; center: { lat: number; lng: number; label: string }; results: SearchResult[]; f: Filters;
  mapView: boolean; basePath: string; fixed?: Record<string, string | undefined>;
  pgHref: (id: number, pos: number | undefined, listQs: string) => string; empty: ReactNode; rankPing: boolean;
  live?: boolean; modeChips?: ReactNode; estimateNote?: string;
  unconfirmed?: { osmId: string; name: string; address: string; area: string; lat: number; lng: number; km: number; minutes: number; gender: "male" | "female" | "any" | null }[];
}) {
  // The current choices as URL values, built from the parsed filters so junk params never travel on.
  const current = { ...fixed, view: mapView ? "map" : undefined, max_rent: f.maxRent?.toString(), gender: f.gender, sharing: f.sharing?.toString(), priority: f.priority, km: f.km?.toString() };
  const href = (key: string, value: string) => `${basePath}${toggleParam(current, key, value)}`;
  // Priorities act like radio buttons: tapping the selected one keeps it.
  const priorityHref = (value: string) => `${basePath}${toggleParam({ ...current, priority: undefined }, "priority", value)}`;
  // The list's own choices ride along to the PG page so its back button returns to this exact list.
  const listQs = toggleParam(current, "view", "").slice(1);
  const filtered = f.maxRent !== undefined || f.gender !== undefined || f.sharing !== undefined || f.km !== undefined;
  // Rent and rooms are unknown for OpenStreetMap PGs: budget and sharing filter only checked PGs, and the rest stay listed, labelled.
  const rentFilter = f.maxRent !== undefined || f.sharing !== undefined;
  // Open "More filters" when it holds a choice no chip shows.
  const customChoice = (f.maxRent !== undefined && !BUDGETS.includes(f.maxRent)) || (f.sharing ?? 0) > 2;
  const sources = results.flatMap((r) => r.commuteSource ?? []);
  // Said once above the list when every time is a guess; per row only when guesses sit among traffic-based times.
  const allEstimated = sources.length > 0 && sources.every((s) => s !== "tomtom");
  // Gender and distance narrow OpenStreetMap PGs too (gender from the name); budget and sharing can't, so they stay listed.
  const showArea = !mapView && unconfirmed.length > 0;
  const groups = new Map<string, typeof unconfirmed>();
  for (const u of unconfirmed) groups.set(u.area, [...(groups.get(u.area) ?? []), u]);
  const areaGroups = [...groups].sort(([a], [b]) => Number(!a) - Number(!b)); // nearest first, unnamed last
  const areaSection = showArea && (
    <section className="unconfirmed" aria-labelledby="unconfirmed-head">
      <h2 id="unconfirmed-head">{rentFilter ? "Rent not known yet for these" : "PGs by area"}</h2>
      <p className="muted small">
        {rentFilter ? "These PGs haven't shared their rent or rooms, so the budget and sharing filters can't check them. "
          : "Found on OpenStreetMap. Rent and rooms aren't listed yet: "}
        Google Maps often has reviews and the owner&apos;s number, so check there and call before you visit.
      </p>
      <p className="small"><a href={mapsSearch(`PG near ${center.label}`)}>More PGs near {center.label} on Google Maps</a></p>
      {areaGroups.map(([area, pgs], i) => (
        <details key={area || "other"} open={i < 2}>
          <summary><h3>{area || "Other areas"}</h3> <span className="muted small">{pgs.length} {pgs.length === 1 ? "PG" : "PGs"}</span></summary>
          <ul>
            {pgs.map((u) => (
              <li key={u.osmId}>
                <b>{u.name}</b>
                {u.address && <span className="muted small">{u.address}</span>}
                <span className="small">
                  {u.gender && <>{genderText[u.gender]} · </>}
                  {u.km.toFixed(1)} km away{!live && <>, about {u.minutes} min commute</>} · <span className="tag">Rent not listed yet</span>
                </span>
                <span className="small">
                  <a href={mapsSearch(u.name, u.area)}>See on Google Maps</a> · <a href={`https://www.openstreetmap.org/${u.osmId}`}>OpenStreetMap</a>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
  const pins = results.map((r) => ({
    lat: r.lat, lng: r.lng, label: r.name, price: shortRupees(r.rent), href: pgHref(r.id, undefined, listQs),
    detail: `${live ? `${r.distanceKm.toFixed(1)} km away · ` : r.amMinutes !== null ? `${r.amMinutes} min at 9 am · ` : ""}${rupees(r.rent)} a month`,
  }));
  const dots = unconfirmed.map((u) => ({
    lat: u.lat, lng: u.lng, label: u.name, dot: true,
    detail: `${u.km.toFixed(1)} km away${live ? "" : `, about ${u.minutes} min commute`} · rent not listed yet`,
    more: { href: mapsSearch(u.name, u.area), text: "See on Google Maps" },
  }));
  const allPins = [...pins, ...dots];

  return (
    <PageTransition>
    <TopbarTitle>{topbar}</TopbarTitle>
    <div className="park-split">
    <div className="park-main">
      <section className="hero">
        <Headline text={title} />
        {modeChips}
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
            {Object.entries(fixed).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
            {f.priority && <input type="hidden" name="priority" value={f.priority} />}
            {mapView && <input type="hidden" name="view" value="map" />}
            {f.km && <input type="hidden" name="km" value={f.km} />}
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

      {mapView && allPins.length > 0 ? (
        <>
          <p className="list-note">
            {allPins.length} {allPins.length === 1 ? "PG" : "PGs"} within {f.km ?? PARK_RADIUS_KM} km
            {dots.length > 0 && results.length > 0 && <> ({results.length} checked, {dots.length} with rent not listed yet)</>}
          </p>
          <PgMap tall park={center} pins={allPins} />
        </>
      ) : results.length === 0 ? (
        <>
        {/* No checked PGs yet: the real ones come first, the "none verified yet" note after them. */}
        {areaSection}
        <div className="empty">
          {filtered && !showArea ? (
            <>
              <h2>No PGs match these filters</h2>
              <p className="muted">Try a wider distance, a higher budget or any sharing.</p>
              <Link href={`${basePath}${toggleParam(fixed, "", "")}`}>Clear filters</Link>
            </>
          ) : (
            <>
              {empty}
              {filtered && <p><Link href={`${basePath}${toggleParam(fixed, "", "")}`}>Clear filters</Link></p>}
            </>
          )}
        </div>
        </>
      ) : (
        <>
          <div className="list-head">
            <p className="list-note">
              {results.length} checked {results.length === 1 ? "PG" : "PGs"} within {f.km ?? PARK_RADIUS_KM} km
              {allEstimated && !live && <>. {estimateNote}</>}
            </p>
            {!mapView && (
              <nav className="chips sort" aria-labelledby="priority-label">
                <span id="priority-label" className="chips-label">What matters most</span>
                {PRIORITY_CHIPS.filter((c) => !(live && c.value === "commute")).map((c) => (
                  <Link key={c.label} className="chip" href={priorityHref(c.value)} scroll={false} transitionTypes={["filter"]}
                    aria-current={(f.priority ?? "") === c.value ? "true" : undefined}>
                    {c.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>

          <ol className="results">
            {rankPing && <RankPing event="view" n={Math.min(results.length, 50)} k={listQs} />}
            {results.map((r, i) => (
              <ViewTransition key={r.id} enter={ON_FILTER} exit={ON_FILTER} update={ON_FILTER} default="none">
              <RevealItem style={{ "--i": i } as React.CSSProperties}>
                <Link className="result" href={pgHref(r.id, i + 1, listQs)} transitionTypes={["nav-forward"]}>
                  {/* Same names on the PG page: the meter and name morph into its header. */}
                  {live ? <div className="meter"><span className="min">{r.distanceKm.toFixed(1)}</span> <span className="unit">km away</span></div>
                    : <ViewTransition name={`meter-${r.id}`} share="morph" default="none"><Meter minutes={r.amMinutes} /></ViewTransition>}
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
                    {!live && (r.pmMinutes !== null || (!allEstimated && r.commuteSource && r.commuteSource !== "tomtom")) && (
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
        </>
      )}
      {!mapView && results.length > 0 && areaSection}
      {/* In map view the toggle stays even with nothing to show, so there's always a way back to the list. */}
      {(allPins.length > 0 || mapView) && (
        <Link className="view-toggle no-print" href={href("view", mapView ? "" : "map")} scroll={false}>
          {mapView ? "List" : "Map"}
        </Link>
      )}
    </div>
    {!mapView && allPins.length > 0 && <DesktopMap park={center} pins={allPins} />}
    </div>
    </PageTransition>
  );
}
