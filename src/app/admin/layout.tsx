import Link from "next/link";
import { requireAdmin } from "@/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // hides the nav; each page also checks, since layouts don't guard child segments
  return (
    <>
      <nav className="admin-nav no-print" aria-label="Admin">
        <Link href="/admin">Overview</Link>
        <Link href="/admin/pg/new">Add a PG</Link>
        <Link href="/admin/reviews">Review queue</Link>
        <Link href="/admin/import">Import a spreadsheet</Link>
        <Link href="/admin/calls">PGs to call</Link>
      </nav>
      {children}
    </>
  );
}
