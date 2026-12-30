import { requireAdmin } from "@/auth";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { photo, pg, room } from "@/db/schema";
import { addedAs, getLead, leadMobile, leadTel } from "@/lib/callLeads";
import { verifiedText } from "@/lib/format";
import { googleEnabled } from "@/lib/google";
import {
  addPhotosAction, clearGoogleAction, deletePhotoAction, findOnGoogleAction, markVerifiedAction, savePgAction,
} from "../../actions";

export default async function EditPg({ params, searchParams }: PageProps<"/admin/pg/[id]">) {
  await requireAdmin();
  const raw = (await params).id;
  const q = await searchParams;
  const db = await getDb();
  const isNew = raw === "new";
  const p = isNew ? null : (await db.select().from(pg).where(eq(pg.id, Number(raw) || 0)))[0];
  if (!isNew && !p) notFound();
  const rooms = p ? await db.select().from(room).where(eq(room.pgId, p.id)) : [];
  const photos = p ? await db.select({ id: photo.id }).from(photo).where(eq(photo.pgId, p.id)) : [];
  const roomFor = (n: number) => rooms.find((r) => r.sharing === n);
  const leadId = isNew && typeof q.lead === "string" ? q.lead : null;
  const already = leadId ? await addedAs(leadId) : null;
  const lead = leadId && !already ? await getLead(leadId) : null;
  const mobile = leadMobile(lead?.phone ?? null);

  return (
    <>
      <h1>{p ? p.name : "Add a PG"}</h1>
      {p && <p className="small">{verifiedText(p.verifiedAt)}. <Link href={`/pg/${p.id}`}>View public page</Link></p>}
      {/* submittedBy is the account id, which is the owner's lowercased email. */}
      {p?.source === "owner" && <p className="small">Listed by an owner ({p.submittedBy ?? "account deleted"})</p>}
      {p?.source === "import" && <p className="small">Imported</p>}
      {already && <p className="notice" role="status">This PG was already added from the call list. <Link href={`/admin/pg/${already}`}>Open it</Link></p>}
      {lead && <p className="small">From OpenStreetMap{lead.phone ? <>: call <a href={leadTel(lead.phone)}>{lead.phone}</a></> : ", no phone listed"}. Fill in what the owner tells you.</p>}
      {typeof q.error === "string" && <p className="error" role="alert">{q.error}</p>}
      {q.saved && <p className="notice" role="status">Saved.</p>}
      {typeof q.google === "string" && <p className="notice" role="status">Linked to Google Maps place: {q.google}. If that&apos;s the wrong place, unlink it below.</p>}

      <form action={savePgAction} className="stack">
        <input type="hidden" name="id" value={p ? p.id : "new"} />
        {lead && <input type="hidden" name="lead" value={lead.osmId} />}
        <label>Name<input name="name" required defaultValue={p?.name ?? lead?.name} /></label>
        <label>Address<input name="address" required defaultValue={p?.address ?? lead?.address} /></label>
        <div className="row">
          <label style={{ flex: 1 }}>Latitude<input name="lat" required inputMode="decimal" defaultValue={p?.lat ?? lead?.lat} placeholder="12.8456" /></label>
          <label style={{ flex: 1 }}>Longitude<input name="lng" required inputMode="decimal" defaultValue={p?.lng ?? lead?.lng} placeholder="77.6603" /></label>
        </div>
        <p className="small muted">In Google Maps, long-press the PG&apos;s gate and copy the two numbers shown.</p>
        <label>For
          <select name="gender" defaultValue={p?.gender ?? "any"}>
            <option value="male">Men</option><option value="female">Women</option><option value="any">Men and women</option>
          </select>
        </label>
        <div className="row">
          <label style={{ flex: 1 }}>Deposit (₹)<input name="deposit" type="number" required min={0} defaultValue={p?.deposit} /></label>
          <label style={{ flex: 1 }}>Notice period (days)<input name="noticeDays" type="number" required min={0} defaultValue={p?.noticeDays ?? 30} /></label>
        </div>
        <label>Food<input name="food" defaultValue={p?.food} placeholder="e.g. Breakfast and dinner, veg only" /></label>
        <label>Rules<textarea name="rules" defaultValue={p?.rules} placeholder="Gate timings, visitors, smoking, alcohol" /></label>
        <label>Owner&apos;s mobile<input name="ownerPhone" required inputMode="tel" defaultValue={p ? `+${p.ownerPhone}` : mobile ? `+${mobile}` : ""} /></label>
        <label className="check"><input type="checkbox" name="phonePublic" defaultChecked={p?.phonePublic} /> <span>The owner agreed to show this number publicly</span></label>

        <h2>Rooms</h2>
        <p className="small muted">Fill in rent only for the room types this PG has.</p>
        {[1, 2, 3, 4].map((n) => (
          <div className="rooms-edit" key={n}>
            <b style={{ alignSelf: "center" }}>{n === 1 ? "Single" : `${n} sharing`}</b>
            <label>Rent (₹)<input name={`rent${n}`} type="number" min={1000} defaultValue={roomFor(n)?.rent} /></label>
            <label>Beds free<input name={`vacancies${n}`} type="number" min={0} defaultValue={roomFor(n)?.vacancies} /></label>
          </div>
        ))}

        <h2>Online reputation</h2>
        <p className="small muted">From the PG&apos;s Google Maps listing. Write the summary in your own words; don&apos;t copy reviews.</p>
        <div className="row">
          <label style={{ flex: 1 }}>Google rating<input name="onlineRating" type="number" step="0.1" min={1} max={5} defaultValue={p?.onlineRating ?? ""} /></label>
          <label style={{ flex: 1 }}>Number of reviews<input name="onlineCount" type="number" min={0} defaultValue={p?.onlineCount ?? ""} /></label>
        </div>
        <label>Summary<textarea name="onlineSummary" maxLength={600} defaultValue={p?.onlineSummary ?? ""} placeholder="e.g. Food often called repetitive; owners fix problems quickly; two complaints about late deposit refunds." /></label>
        <button className="btn" type="submit">{p ? "Save changes" : "Add PG"}</button>
      </form>

      {p && (
        <>
          <h2>Verification</h2>
          <form action={markVerifiedAction}>
            <input type="hidden" name="id" value={p.id} />
            <button className="btn secondary" type="submit">Mark verified today</button>
          </form>

          <h2>Photos</h2>
          <div className="row">
            {photos.map((ph) => (
              <form action={deletePhotoAction} key={ph.id} className="stack">
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="photoId" value={ph.id} />
                {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                <img src={`/api/photos/${ph.id}`} alt="" style={{ height: "6rem", borderRadius: 6 }} />
                <button className="btn secondary" type="submit">Delete</button>
              </form>
            ))}
          </div>
          <form action={addPhotosAction} className="stack" style={{ marginTop: "1rem" }}>
            <input type="hidden" name="id" value={p.id} />
            <label>Add photos (JPG, PNG or WebP, up to 1 MB each and 3 MB per upload)<input type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp" /></label>
            <button className="btn secondary" type="submit">Upload photos</button>
          </form>

          {googleEnabled() && (
            <>
              <h2>Google reviews</h2>
              {p.googlePlaceId ? (
                <form action={clearGoogleAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <p className="small">Linked to a Google Maps place. Visitors can load its reviews live.</p>
                  <button className="btn secondary" type="submit">Unlink Google place</button>
                </form>
              ) : (
                <form action={findOnGoogleAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="btn secondary" type="submit">Find on Google</button>
                </form>
              )}
            </>
          )}
          <h2>Poster</h2>
          <p><Link href={`/admin/pg/${p.id}/poster`}>Print a QR poster for residents to leave reviews</Link></p>
        </>
      )}
    </>
  );
}
