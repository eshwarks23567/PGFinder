"use client";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { PgMap } from "./PgMap";
import RotatingText, { type RotatingTextRef } from "./reactbits/RotatingText";
import { groupByCluster, mapsSearch, shortRupees } from "@/lib/format";

type Park = { id: number; name: string; cluster: string; lat: number; lng: number; pgCount: number };
type HomePin = { id: number; name: string; lat: number; lng: number; rent: number };
type Dot = { name: string; area: string; lat: number; lng: number };

const subscribe = (cb: () => void) => {
  const m = matchMedia("(prefers-reduced-motion: reduce)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Home hero: the park name in the headline cycles (React Bits RotatingText), the map glides to that park and its row
 * lights up. Pointing at a row pauses the cycle on that park.
 */
export function HomeHero({ parks, pins, dots = [] }: { parks: Park[]; pins: HomePin[]; dots?: Dot[] }) {
  const reduced = useSyncExternalStore(subscribe, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  // Once someone touches, drags or tabs into the map, stop cycling for good: never pull the map away from them.
  const [handsOn, setHandsOn] = useState(false);
  // Before the first change the whole map shows (no focus), so the first glide reads as "zooming in on a park".
  const [moved, setMoved] = useState(false);
  const rotator = useRef<RotatingTextRef>(null);
  const cycling = parks.length > 1 && !reduced && !handsOn;
  const point = (i: number) => { rotator.current?.jumpTo(i); setActive(i); setMoved(true); setHeld(true); };
  const release = (e: React.SyntheticEvent<HTMLElement>) => { if (document.activeElement !== e.currentTarget) setHeld(false); };
  let i = 0; // one stagger across every row

  return (
    <section className="hero home-hero">
      <div className="home-head">
        <h1 className="home-title">
          PGs near
          <span className="sr-only"> your tech park</span>
          {parks.length > 0 && !reduced ? (
            <span className="home-rotor" aria-hidden="true">
              <RotatingText ref={rotator} texts={parks.map((p) => p.name)} auto={cycling && !held} rotationInterval={2800}
                staggerDuration={0.04} highlightColor="#ffcf33"
                onNext={(n) => { setActive(n); setMoved(true); }} />
            </span>
          ) : <span className="home-rotor static" aria-hidden="true">your tech park</span>}
        </h1>
        <p className="lede">Pick your tech park. We rank the PGs around it by commute time, rent and what verified residents say.</p>
      </div>
      {parks.length > 0 && (
        <div className="home-map" onPointerDown={() => setHandsOn(true)} onFocus={() => setHandsOn(true)} onWheel={() => setHandsOn(true)}>
          <PgMap tall pins={[
            ...pins.map((p) => ({ lat: p.lat, lng: p.lng, label: p.name, price: shortRupees(p.rent), href: `/pg/${p.id}`, detail: `From ${shortRupees(p.rent)} a month` })),
            ...dots.map((d) => ({ lat: d.lat, lng: d.lng, label: d.name, dot: true, detail: d.area ? `${d.area} · rent not listed yet` : "Rent not listed yet", more: { href: mapsSearch(d.name, d.area), text: "See on Google Maps" } })),
          ]}
            parks={parks.map((p) => ({ lat: p.lat, lng: p.lng, label: p.name }))}
            focus={moved && parks[active] ? parks[active] : null} />
        </div>
      )}
      <div className="home-list">
        {groupByCluster(parks).map(([area, list]) => (
          <div key={area}>
            <h2 className="area">{area}</h2>
            <ul className="parks">
              {list.map((p) => {
                const n = parks.indexOf(p);
                return (
                  <li key={p.id} style={{ "--i": i++ } as React.CSSProperties}>
                    <Link href={`/park/${p.id}`} transitionTypes={["nav-forward"]} data-active={moved && n === active ? "" : undefined}
                      onPointerEnter={() => point(n)} onPointerLeave={release} onFocus={() => point(n)} onBlur={() => setHeld(false)}>
                      {p.name}
                      <span className="count">{p.pgCount === 0 ? "No PGs yet" : `${p.pgCount} ${p.pgCount === 1 ? "PG" : "PGs"}`}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
