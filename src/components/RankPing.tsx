"use client";
import { useEffect, useRef } from "react";

/**
 * Tells the server a list of n cards was viewed, or a PG was opened from position n. Sent from the browser, not the
 * server render, so link prefetching never counts. once: a new `k` (the list's filters) counts as a new view.
 */
export function RankPing({ event, n, k = "" }: { event: "view" | "open"; n: number; k?: string }) {
  const sent = useRef("");
  useEffect(() => {
    const id = `${event}:${n}:${k}`;
    if (sent.current === id) return; // React's development double effect
    sent.current = id;
    fetch("/api/rank-stats", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify(event === "view" ? { event, count: n } : { event, pos: n }),
    }).catch(() => {});
  }, [event, n, k]);
  return null;
}
