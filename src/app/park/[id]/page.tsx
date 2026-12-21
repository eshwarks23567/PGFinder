import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { Meter } from "@/components/Meter";
import { getDb } from "@/db";
import { visit } from "@/db/schema";
import { PARK_RADIUS_KM } from "@/lib/commute";
import { genderText, ratingText, rupees, verifiedText } from "@/lib/format";
import { filtersSchema, getPark, searchPgs } from "@/lib/queries";

async function recordVisit() {
  const vid = (await cookies()).get("vid")?.value;
  if (!vid) return;
  const db = await getDb();
  await db.insert(visit).values({ day: new Date().toISOString().slice(0, 10), visitorId: vid }).onConflictDoNothing();
}

export default async function ParkPage({ params, searchParams }: PageProps<"/park/[id]">) {
  const park = await getPark(Number((await params).id) || 0);
  if (!park || park.status !== "live") notFound();
  const f = filtersSchema.parse(await searchParams);
  const results = (await searchPgs(park.id, f)) ?? [];
  await recordVisit();
  const filtered = Object.values(f).some((v) => v !== undefined);
  const sources = results.flatMap((r) => r.commuteSource ?? []);
  // Said once above the list when every time is a guess; per row only when guesses sit among traffic-based times.
  const allEstimated = sources.length > 0 && sources.every((s) => s !== "tomtom");

  return (
    <>
      <section className="hero">
        <h1>PGs near {park.name}</h1>
        <p className="lede">Ranked by commute, rent against your budget, and resident ratings.</p>
        <form className="filters" method="get">
          <label className="budget">
            Monthly budget (₹)
            <input name="max_rent" type="number" inputMode="numeric" min={1000} step={500} placeholder="e.g. 10000" defaultValue={f.maxRent ?? ""} />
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
          <p className="list-note">
            {results.length} {results.length === 1 ? "PG" : "PGs"} within {PARK_RADIUS_KM} km
            {allEstimated && <>. Commute times are estimates from distance until live traffic data is connected</>}
          </p>
          <ol className="results">
            {results.map((r) => (
              <li key={r.id}>
                <Link className="result" href={`/pg/${r.id}?park=${park.id}`}>
                  <Meter minutes={r.amMinutes} />
                  <div>
                    <h3>{r.name}</h3>
                    <p className="muted small">{r.address}</p>
                    <p>
                      <span className="rent">{rupees(r.rent)}</span> a month, {r.matchingSharing === 1 ? "single room" : `${r.matchingSharing} sharing`}
                      {r.pmMinutes !== null && <>. {r.pmMinutes} min back at 6 pm</>}
                      {!allEstimated && r.commuteSource && r.commuteSource !== "tomtom" && <> <span className="tag">estimated</span></>}
                    </p>
                    <p className="small">{ratingText(r.ratingLabel, r.reviewCount, r.onlineCount)}</p>
                    <p className="small muted">{genderText[r.gender]}. {verifiedText(r.verifiedAt)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
