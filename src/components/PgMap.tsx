"use client";
import { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

type Point = { lat: number; lng: number; label: string };
/** price: shown on the pin instead of a plain marker. dot: a small dot (PGs with no known rent). href, detail and more fill the popup. */
export type Pin = Point & { price?: string; href?: string; detail?: string; dot?: boolean; more?: { href: string; text: string } };

function popupContent(p: Pin) {
  const box = document.createElement("div");
  const title = document.createElement(p.href ? "a" : "b");
  title.textContent = p.label;
  if (p.href) (title as HTMLAnchorElement).href = p.href;
  box.append(title);
  if (p.detail) box.append(Object.assign(document.createElement("p"), { textContent: p.detail }));
  if (p.more) box.append(Object.assign(document.createElement("a"), { href: p.more.href, textContent: p.more.text, className: "more" }));
  return box;
}

/** parks: extra yellow markers (home map). focus: glide to this point whenever it changes. */
export function PgMap({ pins, park, parks = [], focus, tall }: {
  pins: Pin[]; park?: Point; parks?: Point[]; focus?: { lat: number; lng: number } | null; tall?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | undefined>(undefined);
  const key = JSON.stringify({ pins, park, parks });
  useEffect(() => {
    let map: import("maplibre-gl").Map | undefined;
    let cancelled = false; // cleanup can run before the library loads; without this, both maps get built
    import("maplibre-gl").then(({ Map, Marker, Popup, LngLatBounds, setWorkerUrl }) => {
      setWorkerUrl("/maplibre-gl-worker.mjs"); // copied from node_modules by postinstall; bundlers can't resolve it
      const first = pins[0] ?? park ?? parks[0];
      if (cancelled || !ref.current || !first) return;
      map = new Map({
        container: ref.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [first.lng, first.lat],
        zoom: 14,
        cooperativeGestures: true,
      });
      mapRef.current = map;
      const bounds = new LngLatBounds([first.lng, first.lat], [first.lng, first.lat]);
      // ponytail: one DOM marker per PG; fine for a few hundred, switch dots to a GeoJSON circle layer past ~2,000.
      for (const [i, p] of pins.entries()) {
        const el = p.price ? Object.assign(document.createElement("button"), { className: "pin", textContent: p.price, type: "button" })
          // Out of the tab order: the list beside or below every map carries the same PGs, so keyboards skip the dots.
          : p.dot ? Object.assign(document.createElement("button"), { className: "dot", type: "button", tabIndex: -1 }) : undefined;
        el?.style.setProperty("--i", String(Math.min(i, 12))); // staggered drop-in
        el?.setAttribute("aria-label", p.price ? `${p.label}, ${p.price}` : p.label);
        // A keyboard press fires Marker's own toggle and then a click that reaches the map and toggles back; stop the second.
        el?.addEventListener("click", (e) => { if (e.detail === 0) e.stopPropagation(); });
        const popup = new Popup({ offset: 16 }).setDOMContent(popupContent(p));
        // Mark the pin whose popup is open (iPhone Safari doesn't focus a tapped button, so :focus can't do this).
        popup.on("open", () => el?.classList.add("on"));
        popup.on("close", () => el?.classList.remove("on"));
        new Marker(el ? { element: el } : { color: "#10855f" }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
        bounds.extend([p.lng, p.lat]);
      }
      for (const k of park ? [park, ...parks] : parks) {
        new Marker({ color: "#ffcf33" }).setLngLat([k.lng, k.lat]).setPopup(new Popup().setText(k.label)).addTo(map);
        bounds.extend([k.lng, k.lat]);
      }
      if (pins.length + parks.length + (park ? 1 : 0) > 1) map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
    });
    return () => { cancelled = true; map?.remove(); mapRef.current = undefined; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers the coordinates, not the array identity
  }, [key]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    const to = { center: [focus.lng, focus.lat] as [number, number], zoom: 14 };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) map.jumpTo(to);
    else map.flyTo({ ...to, duration: 1200, essential: false });
  }, [focus?.lat, focus?.lng]); // eslint-disable-line react-hooks/exhaustive-deps -- the point, not the object
  const label = pins.length === 1 ? pins[0].label : `${pins.length} PGs`;
  return <div ref={ref} className={tall ? "map tall" : "map"} role="region" aria-label={`Map showing ${label}${park ? ` and ${park.label}` : ""}`} />;
}
