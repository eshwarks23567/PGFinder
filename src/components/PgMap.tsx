"use client";
import { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

type Point = { lat: number; lng: number; label: string };
/** price: shown on the pin instead of a plain marker. href and detail fill the popup. */
export type Pin = Point & { price?: string; href?: string; detail?: string };

function popupContent(p: Pin) {
  const box = document.createElement("div");
  const title = document.createElement(p.href ? "a" : "b");
  title.textContent = p.label;
  if (p.href) (title as HTMLAnchorElement).href = p.href;
  box.append(title);
  if (p.detail) box.append(Object.assign(document.createElement("p"), { textContent: p.detail }));
  return box;
}

export function PgMap({ pins, park, tall }: { pins: Pin[]; park?: Point; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify({ pins, park });
  useEffect(() => {
    let map: import("maplibre-gl").Map | undefined;
    import("maplibre-gl").then(({ Map, Marker, Popup, LngLatBounds, setWorkerUrl }) => {
      setWorkerUrl("/maplibre-gl-worker.mjs"); // copied from node_modules by postinstall; bundlers can't resolve it
      if (!ref.current || !pins.length) return;
      map = new Map({
        container: ref.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [pins[0].lng, pins[0].lat],
        zoom: 14,
        cooperativeGestures: true,
      });
      const bounds = new LngLatBounds([pins[0].lng, pins[0].lat], [pins[0].lng, pins[0].lat]);
      for (const [i, p] of pins.entries()) {
        const el = p.price ? Object.assign(document.createElement("button"), { className: "pin", textContent: p.price, type: "button" }) : undefined;
        el?.style.setProperty("--i", String(Math.min(i, 12))); // staggered drop-in
        el?.setAttribute("aria-label", `${p.label}, ${p.price}`);
        // A keyboard press fires Marker's own toggle and then a click that reaches the map and toggles back; stop the second.
        el?.addEventListener("click", (e) => { if (e.detail === 0) e.stopPropagation(); });
        const popup = new Popup({ offset: 16 }).setDOMContent(popupContent(p));
        // Mark the pin whose popup is open (iPhone Safari doesn't focus a tapped button, so :focus can't do this).
        popup.on("open", () => el?.classList.add("on"));
        popup.on("close", () => el?.classList.remove("on"));
        new Marker(el ? { element: el } : { color: "#10855f" }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
        bounds.extend([p.lng, p.lat]);
      }
      if (park) {
        new Marker({ color: "#ffcf33" }).setLngLat([park.lng, park.lat]).setPopup(new Popup().setText(park.label)).addTo(map);
        bounds.extend([park.lng, park.lat]);
      }
      if (pins.length > 1 || park) map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
    });
    return () => map?.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers the coordinates, not the array identity
  }, [key]);
  const label = pins.length === 1 ? pins[0].label : `${pins.length} PGs`;
  return <div ref={ref} className={tall ? "map tall" : "map"} role="region" aria-label={`Map showing ${label}${park ? ` and ${park.label}` : ""}`} />;
}
