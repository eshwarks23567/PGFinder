import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";
import { currentUser } from "@/auth";
import { isAdmin } from "@/lib/roles";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "PG Finder: PGs ranked by commute near Bengaluru tech parks",
  description: "Pick your tech park and budget. See PGs ranked by real commute time and verified resident reviews.",
};
export const viewport: Viewport = { themeColor: "#2e6b47" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <html lang="en-IN" className={archivo.variable}>
      <body>
        <header className="site-head">
          <div className="wrap">
            <Link href="/" className="wordmark">PG <span>Finder</span></Link>
            <nav aria-label="Account">
              {u && isAdmin(u.email) && <Link href="/admin">Admin</Link>}
              {u ? <Link href="/me">My reviews</Link> : <Link href="/signin">Sign in</Link>}
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="site-foot">
          <div className="wrap">
            <span>Bengaluru, starting with Electronic City</span>
            <Link href="/privacy">Privacy</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
