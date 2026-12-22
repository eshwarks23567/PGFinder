import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { currentUser } from "@/auth";
import { isAdmin } from "@/lib/roles";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  title: "PG Finder: PGs ranked by commute near Bengaluru tech parks",
  description: "Pick your tech park and budget. See PGs ranked by commute time, rent and verified resident reviews.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <html lang="en-IN" className={geist.variable}>
      <body>
        {/* Animated pieces start hidden; without JavaScript show the final state instead. */}
        <noscript><style>{".headline span{opacity:1!important;filter:none!important;transform:none!important}"}</style></noscript>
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
