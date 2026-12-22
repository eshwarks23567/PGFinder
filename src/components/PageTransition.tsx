import { ViewTransition, type ReactNode } from "react";

// Links tagged nav-forward / nav-back slide pages like a native push and pop; anything else (refresh, filters) doesn't move the page.
const DIRECTION = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition enter={DIRECTION} exit={DIRECTION} default="none">{children}</ViewTransition>;
}
