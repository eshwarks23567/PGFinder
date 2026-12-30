export type Priority = "balanced" | "commute" | "price" | "food" | "safety";
export type Candidate = {
  id: number;
  rent: number;
  amMinutes: number | null;
  pmMinutes: number | null;
  verifiedAvg: number | null;
  reviewCount: number;
  onlineRating: number | null;
  onlineCount: number | null;
  foodAvg: number | null;
  safetyAvg: number | null;
  verifiedAt: Date | null;
  full: boolean;
  distanceKm?: number; // to the searched place; set by place searches
};
export type RatingLabel = { kind: "verified" | "google" | "none"; value: number | null };
export type Tag = "Shortest commute" | "Closest" | "Lowest rent" | "Top rated by residents" | "Best food" | "Safest";
export type Ranked<T extends Candidate> = T & { score: number; ratingLabel: RatingLabel; tags: Tag[] };

// commute, budget, rating, food, safety
const WEIGHTS: Record<Priority, [number, number, number, number, number]> = {
  balanced: [0.4, 0.3, 0.3, 0, 0],
  commute: [0.65, 0.2, 0.15, 0, 0],
  price: [0.2, 0.6, 0.2, 0, 0],
  food: [0.25, 0.2, 0.15, 0.4, 0],
  safety: [0.25, 0.2, 0.15, 0, 0.4],
};
const NEAR_BALANCED: [number, number, number, number, number] = [0.8, 0.1, 0.1, 0, 0];
const PRIOR = 3.5, PRIOR_WEIGHT = 5, RESIDENT_WEIGHT = 3, GOOGLE_CAP = 60, GOOGLE_UNKNOWN_COUNT = 10;
const DAY = 86_400_000;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const stars = (x: number) => (x - 1) / 4; // 1–5 stars → 0–1
const worst = (r: Candidate) => { const k = [r.amMinutes, r.pmMinutes].filter((m): m is number => m !== null); return k.length ? Math.max(...k) : null; };

/** Where a value sits in this list, lower being better: best 1, worst 0, unknown 0.5; all equal is 1. */
function spread(vals: (number | null)[]): (v: number | null) => number {
  const k = vals.filter((v): v is number => v !== null);
  const lo = Math.min(...k), hi = Math.max(...k);
  return (v) => (v === null ? 0.5 : hi === lo ? 1 : (hi - v) / (hi - lo));
}

/** The worse of the morning and evening trips: ≤15 min is 1, 45 min is 0.6, 90 min or more is 0; unknown is 0.5. */
export function commuteScore(am: number | null, pm: number | null): number {
  const known = [am, pm].filter((m): m is number => m !== null);
  if (!known.length) return 0.5;
  const m = Math.max(...known);
  if (m <= 15) return 1;
  if (m <= 45) return 1 - 0.4 * ((m - 15) / 30);
  return Math.max(0, 0.6 - 0.6 * ((m - 45) / 45));
}

/** Under a set budget: 0.8 plus up to 0.2 for the share saved. Without one: against the area median (median 0.5, a third cheaper 1). */
export function budgetScore(rent: number, maxRent?: number, medianRent?: number): number {
  if (maxRent) return 0.8 + 0.2 * clamp01((maxRent - rent) / maxRent);
  if (medianRent) return clamp01(0.5 + 1.5 * ((medianRent - rent) / medianRent));
  return 0.5;
}

/** Full score for 30 days after the last check, then down to 0.85 at 90 days; never checked counts as 90+. */
export function freshness(verifiedAt: Date | null, now = new Date()): number {
  if (!verifiedAt) return 0.85;
  const days = (now.getTime() - verifiedAt.getTime()) / DAY;
  return days <= 30 ? 1 : 1 - 0.15 * clamp01((days - 30) / 60);
}

/**
 * Resident and Google ratings pooled, each review counted (residents ×3), pulled toward a fixed 3.5 until enough back it.
 * Fixed, not the list's own average: a well-rated list would otherwise lift a single 5★ review over 129 Google reviews.
 */
function ratingScore(c: Candidate): number {
  const g = c.onlineRating === null ? 0 : Math.min(c.onlineCount ?? GOOGLE_UNKNOWN_COUNT, GOOGLE_CAP);
  const r = c.verifiedAvg === null ? 0 : RESIDENT_WEIGHT * c.reviewCount;
  const sum = PRIOR_WEIGHT * PRIOR + r * (c.verifiedAvg ?? 0) + g * (c.onlineRating ?? 0);
  return stars(sum / (PRIOR_WEIGHT + r + g));
}

/** A resident category average (food, safety) pulled toward 3.5 with the weight of 3 reviews; none is neutral. */
const categoryScore = (avg: number | null, n: number) => (avg === null || n === 0 ? 0.5 : stars((3 * 3.5 + n * avg) / (3 + n)));

function label(c: Candidate): RatingLabel {
  if (c.verifiedAvg !== null) return { kind: "verified", value: c.verifiedAvg };
  if (c.onlineRating !== null) return { kind: "google", value: c.onlineRating };
  return { kind: "none", value: null };
}

/** Tags for what a PG is best at in this list (ties included). Full PGs and single results get none; resident tags need 2+ reviews. */
function tagsFor<T extends Candidate>(rows: T[], near = false): Map<number, Tag[]> {
  const out = new Map<number, Tag[]>(rows.map((r) => [r.id, []]));
  const open = rows.filter((r) => !r.full);
  if (rows.length < 2) return out;
  const resident = open.filter((r) => r.reviewCount >= 2);
  const measures: [Tag, T[], (r: T) => number | null, "min" | "max"][] = [
    near ? ["Closest", open, (r) => r.distanceKm ?? null, "min"] : ["Shortest commute", open, worst, "min"],
    ["Lowest rent", open, (r) => r.rent, "min"],
    ["Top rated by residents", resident, (r) => r.verifiedAvg, "max"],
    ["Best food", resident, (r) => r.foodAvg, "max"],
    ["Safest", resident, (r) => r.safetyAvg, "max"],
  ];
  for (const [tag, pool, value, dir] of measures) {
    const vals = pool.map(value).filter((v): v is number => v !== null);
    if (!vals.length) continue;
    const best = dir === "min" ? Math.min(...vals) : Math.max(...vals);
    for (const r of pool) {
      const t = out.get(r.id)!;
      if (value(r) === best && t.length < 2) t.push(tag);
    }
  }
  return out;
}

/** near: someone wants to live near a place, so distance to it takes the commute's place (and its tag becomes "Closest"). */
export function rankPgs<T extends Candidate>(rows: T[], o: { maxRent?: number; medianRent?: number; priority?: Priority; now?: Date; near?: boolean } = {}): Ranked<T>[] {
  const priority = o.priority ?? "balanced";
  // Living near a place: under "Balanced" distance leads (closest first unless far worse on price and rating); other priorities still re-weigh.
  const [wc, wb, wr, wf, ws] = o.near && priority === "balanced" ? NEAR_BALANCED : WEIGHTS[priority];
  // The chosen measure is scored against this list, so "Commute" puts the shortest trip first even when all trips are short.
  const commuteRel = o.near ? spread(rows.map((r) => r.distanceKm ?? null)) : priority === "commute" ? spread(rows.map(worst)) : null;
  const rentRel = priority === "price" ? spread(rows.map((r) => r.rent)) : null;
  const tags = tagsFor(rows, o.near);
  return rows
    .map((r) => {
      const commute = commuteRel ? commuteRel(o.near ? r.distanceKm ?? null : worst(r)) : commuteScore(r.amMinutes, r.pmMinutes);
      const budget = rentRel ? rentRel(r.rent) : budgetScore(r.rent, o.maxRent, o.medianRent);
      const parts = wc * commute + wb * budget + wr * ratingScore(r) + wf * categoryScore(r.foodAvg, r.reviewCount) + ws * categoryScore(r.safetyAvg, r.reviewCount);
      return { ...r, score: parts * freshness(r.verifiedAt, o.now), ratingLabel: label(r), tags: tags.get(r.id)! };
    })
    .sort((a, b) => Number(a.full) - Number(b.full) || b.score - a.score);
}
