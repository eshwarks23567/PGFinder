import Link from "next/link";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import { ContactButtons } from "@/components/ContactButtons";
import { GoogleReviews } from "@/components/GoogleReviews";
import { Meter } from "@/components/Meter";
import { PageTransition } from "@/components/PageTransition";
import { PgMap } from "@/components/PgMap";
import { PgPhotos } from "@/components/PgPhotos";
import { RankPing } from "@/components/RankPing";
import { TopbarTitle } from "@/components/AppNav";
import { fromRent, genderText, rupees, verifiedText } from "@/lib/format";
import { backToList, backToNear } from "@/lib/chips";
import { googleEnabled, mapsLink } from "@/lib/google";
import { getPark, getPg } from "@/lib/queries";
import { currentUser } from "@/auth";
import { isAdmin } from "@/lib/roles";

const yesNo = (v: boolean | null) => (v === null ? "Not yet" : v ? "Yes" : "No");

export default async function PgPage({ params, searchParams }: PageProps<"/pg/[id]">) {
  const d = await getPg(Number((await params).id) || 0, { admin: isAdmin((await currentUser())?.email) });
  if (!d) notFound();
  const { pg, rooms, photoIds, commutes, reviews, averages } = d;
  const sp = await searchParams;
  const parkId = Number(sp.park) || 0;
  const nearBack = backToNear(typeof sp.near === "string" ? sp.near : null);
  const pos = Number(sp.pos);
  const fromList = Number.isInteger(pos) && pos >= 1 && pos <= 50 ? pos : undefined; // opened from a list card
  const park = parkId ? await getPark(parkId) : null;

  const byPark = new Map<number, { park: string; am?: number; pm?: number; estimated: boolean }>();
  for (const c of commutes) {
    const e = byPark.get(c.parkId) ?? { park: c.park, estimated: false };
    e[c.slot] = c.minutes;
    e.estimated ||= c.source !== "tomtom";
    byPark.set(c.parkId, e);
  }
  const commuteList = [...byPark.entries()].sort(([a], [b]) => (a === parkId ? -1 : b === parkId ? 1 : 0));
  const allEstimated = commuteList.length > 0 && commuteList.every(([, c]) => c.estimated);
  const from = fromRent(rooms);
  const hasOnline = pg.onlineRating !== null || pg.onlineSummary;
  const scores = [["Food", averages.food], ["Cleanliness", averages.cleanliness], ["Safety", averages.safety]] as const;
  const overall = averages.count ? scores.reduce((s, [, v]) => s + v!, 0) / 3 : null;

  return (
    <PageTransition>
    <TopbarTitle>{pg.name}</TopbarTitle>
    {fromList && <RankPing event="open" n={fromList} />}
    <div>
      {park && <p className="back no-print"><Link href={backToList(String(park.id), typeof sp.list === "string" ? sp.list : null)!} transitionTypes={["nav-back"]}>Back to PGs near {park.name}</Link></p>}
      {!park && nearBack && <p className="back no-print"><Link href={nearBack} transitionTypes={["nav-back"]}>Back to PGs near {new URLSearchParams(String(sp.near)).get("label")?.split(",")[0] || "your search"}</Link></p>}
      <PgPhotos name={pg.name} ids={photoIds} />
      <div className="pg-layout">
      <div className="pg-main">
      <section className="pg-head">
        {/* Plain h1: it morphs from the tapped card's name instead of blurring in. */}
        <ViewTransition name={`pg-name-${pg.id}`} share="morph" default="none"><h1>{pg.name}</h1></ViewTransition>
        <p className="muted">{pg.address}</p>
        {overall !== null ? (
          <p className="rating-line"><a href="#reviews">{overall.toFixed(1)}<span aria-hidden="true">★</span><span className="sr-only"> out of 5</span> · {averages.count} verified {averages.count === 1 ? "review" : "reviews"}</a></p>
        ) : pg.onlineRating !== null && (
          <p className="rating-line"><a href="#online">Google rating {pg.onlineRating.toFixed(1)}<span aria-hidden="true">★</span><span className="sr-only"> out of 5</span></a></p>
        )}
        <p className="small muted">{verifiedText(pg.verifiedAt)}</p>
        {from !== null && <p className="print-only"><b>From {rupees(from)}</b> a month</p>}
        <dl className="key-facts">
          <div><dt>For</dt><dd>{genderText[pg.gender]}</dd></div>
          <div><dt>Deposit</dt><dd>{rupees(pg.deposit)}</dd></div>
          <div><dt>Notice</dt><dd>{pg.noticeDays} days</dd></div>
          {pg.food && <div className="wide"><dt>Food</dt><dd>{pg.food}</dd></div>}
        </dl>
      </section>

      <h2>Commute</h2>
      {allEstimated && <p className="small muted">Estimates from distance until live traffic data is connected</p>}
      {commuteList.length === 0 ? <p className="muted">Commute times are being worked out</p> : (
        <div className="stack">
          {commuteList.map(([id, c]) => (
            <div className="commute-row" key={id}>
              {id === parkId ? <ViewTransition name={`meter-${pg.id}`} share="morph" default="none"><Meter minutes={c.am} /></ViewTransition> : <Meter minutes={c.am} />}
              <div>
                <b>{c.park}</b>
                <p className="small">
                  {c.pm !== undefined && <>{c.pm} min back at 6 pm</>}
                  {!allEstimated && c.estimated && <> <span className="tag">estimated</span></>}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2>Rooms</h2>
      <table>
        <thead><tr><th>Room</th><th className="num">Rent a month</th><th className="num">Beds free</th></tr></thead>
        <tbody>
          {rooms.map((r) => (
            <tr key={r.id}>
              <td>{r.sharing === 1 ? "Single" : `${r.sharing} sharing`}</td>
              <td className="num">{rupees(r.rent)}</td>
              <td className="num">{r.vacancies}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {pg.rules && <><h2>House rules</h2><p>{pg.rules}</p></>}

      <h2>Location</h2>
      <PgMap pins={[{ lat: pg.lat, lng: pg.lng, label: pg.name }]} park={park ? { lat: park.lat, lng: park.lng, label: park.name } : undefined} />
      <p className="small"><a href={mapsLink(pg)} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></p>

      <h2 id="reviews">Resident reviews</h2>
      {averages.count > 0 ? (
        <>
          <p className="small muted">Averages out of 5 from {averages.count} verified {averages.count === 1 ? "resident" : "residents"}</p>
          <dl className="bars">
            {scores.map(([label, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd><span className="bar" aria-hidden="true"><span style={{ width: `${(v! / 5) * 100}%` }} /></span>{v!.toFixed(1)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p className="muted">No reviews yet.</p>}
      {reviews.map((r) => (
        <article className="review" key={r.id}>
          <b>{r.author}</b>
          <div className="scores">
            <span>Food {r.food}/5</span><span>Cleanliness {r.cleanliness}/5</span><span>Safety {r.safety}/5</span>
            <span>Deposit returned: {yesNo(r.depositReturned)}</span>
          </div>
          <p>{r.text}</p>
        </article>
      ))}
      <p><Link href={`/pg/${pg.id}/review`}>Lived here? Write a verified review</Link></p>

      {(hasOnline || (googleEnabled() && pg.googlePlaceId)) && (
        <section className="online" id="online">
          <h2>Online reputation (unverified)</h2>
          {pg.onlineRating !== null && (
            <p className="small">
              Google rating {pg.onlineRating.toFixed(1)}★{pg.onlineCount ? ` from ${pg.onlineCount} reviews` : ""}
              {pg.onlineCheckedAt && <>, checked {pg.onlineCheckedAt.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</>}
            </p>
          )}
          {pg.onlineSummary && <p>{pg.onlineSummary}</p>}
          {googleEnabled() && pg.googlePlaceId && <GoogleReviews pgId={pg.id} />}
        </section>
      )}

      </div>
      <aside className="pg-side">
        <ContactButtons pgId={pg.id} ownerListed={pg.phonePublic} fromRent={from} pos={fromList} />
      </aside>
      </div>
    </div>
    </PageTransition>
  );
}
