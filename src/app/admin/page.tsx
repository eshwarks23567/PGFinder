import { requireAdmin } from "@/auth";
import { asc } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { metrics } from "@/lib/admin";
import { verifiedText } from "@/lib/format";

export default async function AdminHome() {
  await requireAdmin();
  const m = await metrics();
  const pgs = await (await getDb()).select({ id: pg.id, name: pg.name, verifiedAt: pg.verifiedAt }).from(pg).orderBy(asc(pg.name));
  const stat = (label: string, value: string | number) => <div className="stat"><b>{value}</b><span className="small">{label}</span></div>;
  return (
    <>
      <h1>Admin</h1>
      <h2>Last 30 days</h2>
      <div className="stats">
        {stat("visitors", m.visitors30d)}
        {stat("owner contacts", m.leads30d)}
        {stat("contacts per visitor", m.contactsPerVisitor)}
        {stat("verified PGs", `${m.verifiedPgs} of ${pgs.length}`)}
        {stat("reviews waiting", m.reviews.pending)}
        {stat("reviews published", m.reviews.approved)}
      </div>
      <h2>Waitlist</h2>
      {m.waitlistByPark.length === 0 ? <p className="muted">No sign-ups yet.</p> : (
        <table><tbody>{m.waitlistByPark.map((w) => <tr key={w.park}><td>{w.park}</td><td className="num">{w.count}</td></tr>)}</tbody></table>
      )}
      <h2>PGs</h2>
      <table>
        <thead><tr><th>Name</th><th>Last verified</th><th /></tr></thead>
        <tbody>
          {pgs.map((p) => (
            <tr key={p.id}>
              <td><Link href={`/admin/pg/${p.id}`}>{p.name}</Link></td>
              <td className="small">{verifiedText(p.verifiedAt)}</td>
              <td className="small"><Link href={`/admin/pg/${p.id}/poster`}>QR poster</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
