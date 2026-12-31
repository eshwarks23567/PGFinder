import Link from "next/link";
import { requireAdmin } from "@/auth";
import { leadsNear, leadTel } from "@/lib/callLeads";
import { mapsSearch } from "@/lib/format";
import { listParks } from "@/lib/queries";
import { refreshLeadsAction, setLeadStatusAction } from "../actions";

export default async function CallList({ searchParams }: PageProps<"/admin/calls">) {
  await requireAdmin();
  const q = await searchParams;
  const parks = await listParks();
  const park = parks.find((p) => p.id === Number(q.park)) ?? parks.find((p) => p.name === "Infosys Electronic City") ?? parks[0];
  const skipped = q.skipped === "1";
  const leads = park ? await leadsNear(park.id, { skipped }) : [];

  return (
    <>
      <h1>PGs to call</h1>
      <p className="small muted">Real PGs from OpenStreetMap. No phone listed? Google Maps usually has it. Call the owner, then add the PG with the details they give you. Phone numbers here are never shown publicly.</p>
      {typeof q.error === "string" && <p className="error" role="alert">{q.error}</p>}
      {typeof q.found === "string" && <p className="notice" role="status">{q.found}</p>}

      <form className="row" method="get">
        <label>Tech park
          <select name="park" defaultValue={park?.id}>
            {parks.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" name="skipped" value="1" defaultChecked={skipped} /> <span>Show skipped</span></label>
        <button className="btn secondary" type="submit">Show</button>
      </form>
      <form action={refreshLeadsAction} style={{ marginTop: "1rem" }}>
        <input type="hidden" name="park" value={park?.id ?? ""} />
        <button className="btn secondary" type="submit">Refresh from OpenStreetMap</button>
      </form>

      <h2>{leads.length} {skipped ? "skipped" : "to call"} near {park?.name}</h2>
      {park && <p className="small"><a href={mapsSearch(`PG near ${park.name}`)}>Find more PGs near {park.name} on Google Maps</a> to add ones OpenStreetMap misses.</p>}
      {leads.length > 0 && (
        <table>
          <thead><tr><th>PG</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{leads.map((l) => (
            <tr key={l.osmId}>
              <td>
                {l.name}
                <span className="small muted" style={{ display: "block" }}>{l.address || "No address in OpenStreetMap"}</span>
                <span className="small" style={{ display: "block" }}>{l.phone ? <a href={leadTel(l.phone)}>{l.phone}</a> : "No phone listed"}</span>
                <span className="small muted" style={{ display: "block" }}>{l.km.toFixed(1)} km away · <a href={mapsSearch(l.name, l.area)}>Google Maps</a></span>
              </td>
              <td>
                <div className="row">
                  {!skipped && <Link className="btn" href={`/admin/pg/new?lead=${encodeURIComponent(l.osmId)}`}>Add as PG</Link>}
                  <form action={setLeadStatusAction}>
                    <input type="hidden" name="osmId" value={l.osmId} />
                    <input type="hidden" name="status" value={skipped ? "new" : "skipped"} />
                    <input type="hidden" name="park" value={park!.id} />
                    {skipped && <input type="hidden" name="skipped" value="1" />}
                    <button className="btn secondary" type="submit">{skipped ? "Put back" : "Not a PG"}</button>
                  </form>
                </div>
              </td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </>
  );
}
