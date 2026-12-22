import { requireAdmin } from "@/auth";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { PrintButton } from "@/components/PrintButton";

export default async function Poster({ params }: PageProps<"/admin/pg/[id]/poster">) {
  await requireAdmin();
  const id = Number((await params).id) || 0;
  const [p] = await (await getDb()).select({ name: pg.name }).from(pg).where(eq(pg.id, id));
  if (!p) notFound();
  const url = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/pg/${id}/review`;
  const qr = await QRCode.toDataURL(url, { width: 600, margin: 1, color: { dark: "#0f1f17", light: "#ffffff" } });
  return (
    <section style={{ textAlign: "center", padding: "2rem 0" }}>
      <p className="no-print"><PrintButton /></p>
      <h1 style={{ fontSize: "2.75rem" }}>Lived here? Leave a verified review</h1>
      <p className="lede" style={{ margin: "1rem auto" }}>Help the next person choosing {p.name}. Scan, sign in with Google, and upload a rent receipt or PG ID card. It takes about two minutes.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
      <img src={qr} alt={`QR code linking to ${url}`} style={{ width: "min(22rem, 80vw)", margin: "1.5rem auto" }} />
      <p className="small muted">{url}</p>
      <p className="wordmark" style={{ display: "inline-block", marginTop: "1rem" }}>PG <span>Finder</span></p>
    </section>
  );
}
