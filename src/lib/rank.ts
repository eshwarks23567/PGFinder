export type Candidate = {
  id: number;
  rent: number;
  amMinutes: number | null;
  pmMinutes: number | null;
  verifiedAvg: number | null;
  onlineRating: number | null;
};
export type RatingLabel = { kind: "verified" | "google" | "none"; value: number | null };
export type Ranked<T extends Candidate> = T & { score: number; ratingLabel: RatingLabel };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function commuteScore(am: number | null, pm: number | null): number {
  const known = [am, pm].filter((m): m is number => m !== null);
  if (!known.length) return 0.5;
  const avg = known.reduce((a, b) => a + b, 0) / known.length;
  return 1 - Math.min(avg, 90) / 90;
}

function rating(c: Candidate): [number, RatingLabel] {
  if (c.verifiedAvg !== null) return [(c.verifiedAvg - 1) / 4, { kind: "verified", value: c.verifiedAvg }];
  if (c.onlineRating !== null) return [(c.onlineRating - 1) / 4, { kind: "google", value: c.onlineRating }];
  return [0.5, { kind: "none", value: null }];
}

export function rankPgs<T extends Candidate>(rows: T[], maxRent?: number): Ranked<T>[] {
  const rents = rows.map((r) => r.rent);
  const lo = Math.min(...rents), hi = Math.max(...rents);
  const budget = (rent: number) =>
    maxRent ? clamp01((maxRent - rent) / maxRent) : hi === lo ? 1 : (hi - rent) / (hi - lo);

  return rows
    .map((r) => {
      const [rate, ratingLabel] = rating(r);
      const score = 0.4 * commuteScore(r.amMinutes, r.pmMinutes) + 0.3 * budget(r.rent) + 0.3 * rate;
      return { ...r, score, ratingLabel };
    })
    .sort((a, b) => b.score - a.score);
}
