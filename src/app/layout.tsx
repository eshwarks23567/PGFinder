import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { BackButton, TabBar } from "@/components/AppNav";
import { currentUser } from "@/auth";
import { isAdmin } from "@/lib/roles";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  title: "PG Finder: PGs ranked by commute near Bengaluru tech parks",
  description: "Pick your tech park and budget. See PGs ranked by commute time, rent and verified resident reviews.",
  applicationName: "PG Finder",
  appleWebApp: { capable: true, title: "PG Finder", statusBarStyle: "default" },
  // Google Search Console's HTML-tag check, which proves to Google's sign-in review that this site is ours.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <html lang="en-IN" className={geist.variable}>
      <body>
        {/* Animated pieces start hidden; without JavaScript show the final state instead. */}
        <noscript><style>{".headline span{opacity:1!important;filter:none!important;transform:none!important}"}</style></noscript>
        <header className="site-head">
          <div className="wrap">
            <Suspense fallback={null}><BackButton /></Suspense>
            {/* The page's h1 already names it for screen readers; this is the small top-bar copy. */}
            <span id="topbar-title" className="topbar-title" aria-hidden="true" />
            <Link href="/" className="wordmark">PG <span>Finder</span></Link>
            <nav aria-label="Account">
              <Link href="/">Explore</Link>
              {u && isAdmin(u.email) && <Link href="/admin">Admin</Link>}
              {u ? <><Link href="/me">My reviews</Link><Link href="/account">Account</Link></> : <Link href="/signin">Sign in</Link>}
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="site-foot">
          <div className="wrap">
            <span>PGs near Bengaluru tech parks</span>
            <Link href="/privacy">Privacy</Link>
            <a href="https://www.openstreetmap.org/copyright">Some listings found via OpenStreetMap</a>
          </div>
        </footer>
        <TabBar signedIn={!!u} admin={!!u && isAdmin(u.email)} />
      </body>
    </html>
  );
}
