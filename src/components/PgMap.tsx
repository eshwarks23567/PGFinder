"use client";
import { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

type Point = { lat: number; lng: number; label: string };

export function PgMap({ pg, park }: { pg: Point; park?: Point }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("maplibre-gl").Map | undefined;
    import("maplibre-gl").then(({ Map, Marker, Popup, LngLatBounds, setWorkerUrl }) => {
      setWorkerUrl("/maplibre-gl-worker.mjs"); // copied from node_modules by postinstall; bundlers can't resolve it
      if (!ref.current) return;
      map = new Map({
        container: ref.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [pg.lng, pg.lat],
        zoom: 14,
        cooperativeGestures: true,
      });
      new Marker({ color: "#2e6b47" }).setLngLat([pg.lng, pg.lat]).setPopup(new Popup().setText(pg.label)).addTo(map);
      if (park) {
        new Marker({ color: "#ffd23f" }).setLngLat([park.lng, park.lat]).setPopup(new Popup().setText(park.label)).addTo(map);
        map.fitBounds(new LngLatBounds([pg.lng, pg.lat], [pg.lng, pg.lat]).extend([park.lng, park.lat]), { padding: 48, maxZoom: 15 });
      }
    });
    return () => map?.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- depends on the coordinates, not the object identity
  }, [pg.lat, pg.lng, pg.label, park?.lat, park?.lng, park?.label]);
  return <div ref={ref} className="map" role="img" aria-label={`Map showing ${pg.label}${park ? ` and ${park.label}` : ""}`} />;
}
