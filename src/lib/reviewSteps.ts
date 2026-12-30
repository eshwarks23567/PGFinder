export type ReviewDraft = {
  food: number; cleanliness: number; safety: number;
  depositReturned: "" | "yes" | "no"; text: string; consent: boolean; proof: boolean;
};

/** Whether a review-form step has its own answers in. Step 3 mirrors the API's rule (20+ characters after trimming). */
export function stepComplete(step: 1 | 2 | 3 | 4, d: ReviewDraft): boolean {
  if (step === 1) return d.food > 0 && d.cleanliness > 0 && d.safety > 0;
  if (step === 2) return true;
  if (step === 3) return d.text.trim().length >= 20;
  return d.proof && d.consent;
}

/** Sends a review. Returns null on success, otherwise a message to show (a dropped connection included). */
export async function postReview(pgId: number, fd: FormData, f: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await f(`/api/pgs/${pgId}/reviews`, { method: "POST", body: fd });
    if (res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return typeof data.error === "string" ? data.error : "Your review couldn't be sent. Try again.";
  } catch {
    return "Couldn't reach PG Finder. Check your connection and try again.";
  }
}
