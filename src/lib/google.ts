import type { LatLng } from "./commute";

// Google Maps Platform terms: review content is fetched live and never stored; only place ids may be kept.
const BASE = "https://places.googleapis.com/v1";
const headers = (mask: string) => ({
  "X-Goog-Api-Key": process.env.GOOGLE_PLACES_KEY!, "X-Goog-FieldMask": mask, "Content-Type": "application/json",
});

export type GoogleReview = {
  author: string; authorUri: string | null; photoUri: string | null; when: string; rating: number; text: string;
};
export type GoogleReviews = { rating: number | null; count: number | null; mapsUri: string | null; reviews: GoogleReview[] };

export const googleEnabled = () => Boolean(process.env.GOOGLE_PLACES_KEY);

type RawReview = {
  rating?: number; relativePublishTimeDescription?: string; text?: { text?: string };
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
};

export async function placeDetails(placeId: string): Promise<GoogleReviews | null> {
  if (!googleEnabled()) return null;
  const res = await fetch(`${BASE}/places/${encodeURIComponent(placeId)}`, {
    headers: headers("rating,userRatingCount,reviews,googleMapsUri"), cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const p = await res.json();
  return {
    rating: p.rating ?? null,
    count: p.userRatingCount ?? null,
    mapsUri: p.googleMapsUri ?? null,
    reviews: ((p.reviews ?? []) as RawReview[]).slice(0, 5).map((r) => ({
      author: r.authorAttribution?.displayName ?? "Google user",
      authorUri: r.authorAttribution?.uri ?? null,
      photoUri: r.authorAttribution?.photoUri ?? null,
      when: r.relativePublishTimeDescription ?? "",
      rating: r.rating ?? 0,
      text: r.text?.text ?? "",
    })),
  };
}

export async function findPlace(query: string, near: LatLng): Promise<{ id: string; name: string; address: string } | null> {
  if (!googleEnabled()) return null;
  const res = await fetch(`${BASE}/places:searchText`, {
    method: "POST",
    headers: headers("places.id,places.displayName,places.formattedAddress"),
    body: JSON.stringify({
      textQuery: query,
      locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 2000 } },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const p = (await res.json()).places?.[0];
  return p ? { id: p.id, name: p.displayName?.text ?? "", address: p.formattedAddress ?? "" } : null;
}

export function mapsLink(p: { name: string; lat: number; lng: number; googlePlaceId: string | null }): string {
  const u = new URL("https://www.google.com/maps/search/");
  u.searchParams.set("api", "1");
  if (p.googlePlaceId) {
    u.searchParams.set("query", p.name);
    u.searchParams.set("query_place_id", p.googlePlaceId);
  } else u.searchParams.set("query", `${p.lat},${p.lng}`);
  return u.toString();
}
