"use client";
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

export type PickerPark = { id: number; name: string; lat: number; lng: number };

/**
 * Tap the map to place the PG's pin; the coordinates fill the inputs below, which can also be typed or pasted.
 * Follows the park <select> named by parkSelect, recentring when it changes.
 */
export function PinPicker({ parks, parkSelect, lat, lng }: { parks: PickerPark[]; parkSelect: string; lat: string; lng: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ lat, lng });
  const api = useRef<{ move: (lat: number, lng: number) => void; centre: (p: PickerPark) => void } | null>(null);

  useEffect(() => {
    let map: import("maplibre-gl").Map | undefined;
    let cancelled = false;
    const select = document.getElementById(parkSelect) as HTMLSelectElement | null;
    const parkNow = () => parks.find((p) => String(p.id) === select?.value) ?? parks[0];
    import("maplibre-gl").then(({ Map, Marker, setWorkerUrl }) => {
      setWorkerUrl("/maplibre-gl-worker.mjs");
      if (cancelled || !ref.current) return;
      const start = parkNow();
      const has = Number(lat) && Number(lng);
      map = new Map({
        container: ref.current, style: "https://tiles.openfreemap.org/styles/liberty",
        center: has ? [Number(lng), Number(lat)] : [start.lng, start.lat], zoom: 14, cooperativeGestures: true,
      });
      new Marker({ color: "#ffcf33" }).setLngLat([start.lng, start.lat]).addTo(map);
      const pin = new Marker({ color: "#10855f", draggable: true });
      const fill = (ll: { lat: number; lng: number }) => setPos({ lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) });
      pin.on("dragend", () => fill(pin.getLngLat()));
      map.on("click", (e) => { pin.setLngLat(e.lngLat).addTo(map!); fill(e.lngLat); });
      if (has) pin.setLngLat([Number(lng), Number(lat)]).addTo(map);
      api.current = {
        move: (la, ln) => pin.setLngLat([ln, la]).addTo(map!),
        centre: (p) => map!.jumpTo({ center: [p.lng, p.lat] }),
      };
    });
    const onPark = () => api.current?.centre(parkNow());
    select?.addEventListener("change", onPark);
    return () => { cancelled = true; select?.removeEventListener("change", onPark); map?.remove(); api.current = null; };
  }, [parks, parkSelect, lat, lng]);

  const typed = (key: "lat" | "lng", value: string) => {
    // Google Maps copies "12.8456, 77.6603" as one string: split a pasted pair into both boxes.
    const [a, b] = value.split(",").map((x) => x.trim());
    const next = b !== undefined ? { lat: a, lng: b } : { ...pos, [key]: value };
    setPos(next);
    if (Number(next.lat) && Number(next.lng)) api.current?.move(Number(next.lat), Number(next.lng));
  };
  return (
    <div className="stack pin-picker">
      <p className="small">Tap the map where your PG&apos;s gate is. You can drag the pin to adjust it.</p>
      <div ref={ref} className="map" aria-label="Map: tap to place your PG" />
      <div className="row">
        <label style={{ flex: 1 }}>Latitude<input name="lat" required inputMode="decimal" value={pos.lat} onChange={(e) => typed("lat", e.target.value)} placeholder="12.8456" /></label>
        <label style={{ flex: 1 }}>Longitude<input name="lng" required inputMode="decimal" value={pos.lng} onChange={(e) => typed("lng", e.target.value)} placeholder="77.6603" /></label>
      </div>
      <p className="small muted">Or paste coordinates from Google Maps: long-press the gate and copy the two numbers shown.</p>
    </div>
  );
}
