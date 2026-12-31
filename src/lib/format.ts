import type { RatingLabel } from "./rank";

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** Map pin label: 8500 → ₹8.5k. */
export const shortRupees = (n: number) => `₹${Number((n / 1000).toFixed(1))}k`;

export function verifiedText(at: Date | null, now = new Date()): string {
  if (!at) return "Not verified yet";
  const days = Math.floor((now.getTime() - at.getTime()) / 86_400_000);
  if (days <= 0) return "Verified today";
  return `Verified ${days} ${days === 1 ? "day" : "days"} ago`;
}

export function ratingText(r: RatingLabel, reviewCount: number, onlineCount: number | null): string {
  if (r.kind === "verified") return `${r.value!.toFixed(1)}★ from ${reviewCount} verified ${reviewCount === 1 ? "resident" : "residents"}`;
  if (r.kind === "google") return `Google rating ${r.value!.toFixed(1)}★${onlineCount ? ` (${onlineCount})` : ""}`;
  return "No reviews yet";
}

export const genderText = { male: "Men", female: "Women", any: "Men and women" } as const;

/** [area, parks] pairs in the order each area first appears. */
export function groupByCluster<T extends { cluster: string }>(parks: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const p of parks) groups.set(p.cluster, [...(groups.get(p.cluster) ?? []), p]);
  return [...groups];
}

/** "Sample PG 1" → "SP": the photo placeholder's letters. */
export const initials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "PG";

/** The "from" price: the cheapest room with a free bed, or the cheapest room when all are full; null with no rooms. */
export function fromRent(rooms: { rent: number; vacancies: number }[]): number | null {
  const free = rooms.filter((r) => r.vacancies > 0);
  const rents = (free.length ? free : rooms).map((r) => r.rent);
  return rents.length ? Math.min(...rents) : null;
}

/** A Google Maps search (an official Maps URL: no key, nothing fetched or stored by us). */
export const mapsSearch = (...words: string[]) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([...words, "Bengaluru"].filter(Boolean).join(", "))}`;
