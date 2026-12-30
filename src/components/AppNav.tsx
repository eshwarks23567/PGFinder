"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { backToList } from "@/lib/chips";

const icon = (d: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS = {
  explore: icon(<><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>),
  reviews: icon(<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />),
  account: icon(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>),
  admin: icon(<path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6z" />),
};

/** Phone tab bar. The emerald pill slides to the active tab; hidden on a PG page, where the Call bar sits instead. */
export function TabBar({ signedIn, admin }: { signedIn: boolean; admin: boolean }) {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "Explore", icon: ICONS.explore, on: path === "/" || path.startsWith("/park") },
    { href: "/me", label: "My reviews", icon: ICONS.reviews, on: path.startsWith("/me") },
    signedIn ? { href: "/account", label: "Account", icon: ICONS.account, on: path.startsWith("/account") }
      : { href: "/signin", label: "Sign in", icon: ICONS.account, on: path.startsWith("/signin") },
    admin ? { href: "/admin", label: "Admin", icon: ICONS.admin, on: path.startsWith("/admin") } : null,
  ].filter((t) => t !== null);
  const active = tabs.findIndex((t) => t.on);
  return (
    <nav className="tabbar no-print" aria-label="Main" style={{ "--n": tabs.length, "--active": active } as React.CSSProperties}>
      <span className="tab-pill" aria-hidden="true" data-hidden={active < 0 || undefined} />
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className="tab" aria-current={t.on ? (path === t.href ? "page" : "true") : undefined}>
          {t.icon}
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Phone top bar back button: review form goes back to its PG, a PG page to its park list, a park list to all parks. */
export function BackButton() {
  const path = usePathname();
  const sp = useSearchParams();
  const list = backToList(sp.get("park"), sp.get("list"));
  const review = path.match(/^\/pg\/(\d+)\/review/);
  const target = review ? { href: `/pg/${review[1]}`, label: "PG" }
    : path.startsWith("/pg/") ? (list ? { href: list, label: "PGs" } : { href: "/", label: "Parks" })
    : path.startsWith("/park/") ? { href: "/", label: "Parks" } : null;
  if (!target) return null;
  return (
    <Link href={target.href} className="topbar-back" transitionTypes={["nav-back"]}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
      {target.label}
    </Link>
  );
}

const noop = () => () => {};
/** Puts this page's title in the phone top bar, next to the back button (the layout can't know the page). */
export function TopbarTitle({ children }: { children: ReactNode }) {
  const slot = useSyncExternalStore(noop, () => document.getElementById("topbar-title"), () => null);
  return slot ? createPortal(children, slot) : null;
}
