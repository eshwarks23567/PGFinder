"use client";
import { useState } from "react";
import Carousel from "./reactbits/Carousel";
import { initials } from "@/lib/format";

function Placeholder({ name }: { name: string }) {
  return <div className="photo-placeholder" role="img" aria-label={`${name}, no photo yet`}><span aria-hidden="true">{initials(name)}</span></div>;
}

/** PG photos as a swipeable slider (React Bits Carousel). No photo, or one that fails to load, shows the PG's initials. */
export function PgPhotos({ name, ids }: { name: string; ids: number[] }) {
  const [failed, setFailed] = useState<number[]>([]);
  const fail = (id: number) => setFailed((f) => (f.includes(id) ? f : [...f, id]));
  if (!ids.length || failed.length === ids.length) return <div className="photos"><Placeholder name={name} /></div>;
  const items = ids.map((id, i) => failed.includes(id) ? <Placeholder key={id} name={name} /> : (
    // eslint-disable-next-line @next/next/no-img-element -- plain img: next/image optimisation uses Vercel free-tier quota
    <img key={id} className="photo" src={`/api/photos/${id}`} alt={`${name}, photo ${i + 1} of ${ids.length}`} draggable={false}
      onError={() => fail(id)}
      // An image can fail before React attaches onError (server-rendered, fast 404); catch that on mount.
      ref={(el) => { if (el?.complete && el.naturalWidth === 0) fail(id); }} />
  ));
  if (items.length === 1) return <div className="photos">{items[0]}</div>;
  return (
    <div className="photos">
      <Carousel items={items} baseWidth="100%" aspectRatio={16 / 10} frame={false} effect="slide" indicator="dots"
        loop draggable theme="light" radius={16} gap={12} />
    </div>
  );
}
