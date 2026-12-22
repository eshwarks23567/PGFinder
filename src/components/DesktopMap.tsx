"use client";
import { useSyncExternalStore, type ComponentProps } from "react";
import { PgMap } from "./PgMap";

const QUERY = "(min-width: 1024px)";
const subscribe = (cb: () => void) => {
  const m = matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** The always-visible side map on desktop. Not mounted on phones, so MapLibre never loads tiles nobody sees. */
export function DesktopMap(props: ComponentProps<typeof PgMap>) {
  const desktop = useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches, () => false);
  return desktop ? <div className="side-map"><PgMap {...props} tall /></div> : null;
}
