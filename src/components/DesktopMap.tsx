"use client";
import { useSyncExternalStore, type ComponentProps } from "react";
import { PgMap } from "./PgMap";

const QUERY = "(min-width: 1024px)";
const subscribe = (cb: () => void) => {
  const m = matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * The always-visible side map on desktop. Its column is in the server HTML so the list never reflows when the map arrives;
 * the map itself mounts only on desktop, so phones never load MapLibre tiles nobody sees.
 */
export function DesktopMap(props: ComponentProps<typeof PgMap>) {
  const desktop = useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches, () => false);
  return <div className="side-map">{desktop ? <PgMap {...props} tall /> : <div className="map tall" />}</div>;
}
