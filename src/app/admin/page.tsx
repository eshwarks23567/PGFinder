import { requireAdmin } from "@/auth";
import { asc } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { metrics, waitingPgs } from "@/lib/admin";
import { rankStats } from "@/lib/rankStats";
import { verifiedText } from "@/lib/format";

export default async function AdminHome() {
  await requireAdmin();
  const m = await metrics();
  const ranks = await rankStats();
  const waiting = await waitingPgs();
  const from = { owner: "Owner", import: "Import", admin: "Admin" } as const;
  const rate = (n: number, views: number) => (views ? `${Math.round((n / views) * 100)}%` : "–");
  const pgs = await (await getDb()).select({ id: pg.id, name: pg.name, verifiedAt: pg.verifiedAt }).from(pg).orderBy(asc(pg.name));
  const stat = (label: string, value: string | number) => <div className="stat"><b>{value}</b><span className="small">{label}</span></div>;
  return (
    <>
      <h1>Admin</h1>
      <h2>Waiting for a check</h2>
      {waiting.length === 0 ? <p className="muted">Nothing waiting.</p> : (
        <table>
          <thead><tr><th>Name</th><th>From</th><th>Sent</th></tr></thead>
          <tbody>{waiting.map((w) => (
            <tr key={w.id}>
              <td><Link href={`/admin/pg/${w.id}`}>{w.name}</Link></td>
              <td className="small">{from[w.source]}</td>
              <td className="small">{w.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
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
      <h2>Ranking</h2>
      {ranks.length === 0 ? <p className="muted">No list views yet.</p> : (
        <table>
          <thead><tr><th>Position</th><th className="num">Views</th><th className="num">Opens</th><th className="num">Contacts</th><th className="num">Open rate</th><th className="num">Contact rate</th></tr></thead>
          <tbody>{ranks.map((r) => (
            <tr key={r.position}>
              <td>{r.position}</td><td className="num">{r.views}</td><td className="num">{r.opens}</td><td className="num">{r.contacts}</td>
              <td className="num">{rate(r.opens, r.views)}</td><td className="num">{rate(r.contacts, r.views)}</td>
            </tr>
          ))}</tbody>
        </table>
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
