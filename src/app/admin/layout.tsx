import Link from "next/link";
import { requireAdmin } from "@/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <nav className="admin-nav no-print" aria-label="Admin">
        <Link href="/admin">Overview</Link>
        <Link href="/admin/pg/new">Add a PG</Link>
        <Link href="/admin/reviews">Review queue</Link>
      </nav>
      {children}
    </>
  );
}
