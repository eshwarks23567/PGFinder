"use client";
import { useState } from "react";
import type { GoogleReviews as Data } from "@/lib/google";

export function GoogleReviews({ pgId }: { pgId: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function load() {
    setState("loading");
    const res = await fetch(`/api/pgs/${pgId}/google-reviews`);
    if (!res.ok) return setState("error");
    setData(await res.json());
    setState("idle");
  }

  if (!data) {
    return (
      <p>
        <button className="btn secondary" onClick={load} disabled={state === "loading"}>
          {state === "loading" ? "Loading Google reviews" : "Show Google reviews"}
        </button>
        {state === "error" && <span className="error"> Google reviews couldn&apos;t be loaded. Try again later.</span>}
      </p>
    );
  }
  return (
    <div>
      <h3>Reviews from Google</h3>
      {data.rating !== null && <p className="small">Google rating {data.rating.toFixed(1)}★ from {data.count} reviews</p>}
      {data.reviews.map((r, i) => (
        <div className="google-review" key={i}>
          {/* eslint-disable-next-line @next/next/no-img-element -- remote Google avatar, shown as-is */}
          {r.photoUri ? <img src={r.photoUri} alt="" referrerPolicy="no-referrer" /> : <span />}
          <div>
            <b>{r.authorUri ? <a href={r.authorUri} target="_blank" rel="noopener noreferrer">{r.author}</a> : r.author}</b>
            <span className="small muted"> {r.rating}★, {r.when}</span>
            <p className="small">{r.text}</p>
          </div>
        </div>
      ))}
      {data.mapsUri && <p className="small"><a href={data.mapsUri} target="_blank" rel="noopener noreferrer">Read more on Google Maps</a></p>}
      <p className="small muted">Content from Google Maps. Not verified by PG Finder.</p>
    </div>
  );
}
