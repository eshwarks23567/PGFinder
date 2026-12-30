"use client";
import { useState, useSyncExternalStore } from "react";
import Stepper, { Step } from "./reactbits/Stepper";
import { postReview, stepComplete, type ReviewDraft } from "@/lib/reviewSteps";

type ScoreKey = "food" | "cleanliness" | "safety";
const REDUCE = "(prefers-reduced-motion: reduce)";
const onMotionChange = (cb: () => void) => { const m = matchMedia(REDUCE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const MISSING = ["", "Rate all three to continue", "", "Write at least 20 characters to continue", "Choose your proof and tick the box to send"];
const WORDS = ["", "very poor", "poor", "okay", "good", "excellent"];

/** 1–5 as tappable buttons: a radio group, so arrow keys and screen readers work as usual. */
function Score({ id, label, value, onChange }: { id: ScoreKey; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <fieldset className="score">
      <legend>{label}{value > 0 && <span className="muted">, {WORDS[value]}</span>}</legend>
      <div className="score-options">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n}>
            <input type="radio" name={id} value={n} checked={value === n} onChange={() => onChange(n)} />
            <span aria-hidden="true">{n}</span>
            <span className="sr-only">{WORDS[n]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The review form in four steps (React Bits Stepper). Answers live in state, so moving between steps keeps them. */
export function ReviewForm({ pgId }: { pgId: number }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [d, setD] = useState<Omit<ReviewDraft, "proof">>({ food: 0, cleanliness: 0, safety: 0, depositReturned: "", text: "", consent: false });
  const [proof, setProof] = useState<File | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false); // pressed Next on an unfinished step: say what's missing
  const reduced = useSyncExternalStore(onMotionChange, () => matchMedia(REDUCE).matches, () => false);
  const draft: ReviewDraft = { ...d, proof: proof !== null };
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit() {
    if (!proof || state === "sending" || !stepComplete(4, draft)) return;
    setState("sending");
    setError("");
    const fd = new FormData();
    for (const k of ["food", "cleanliness", "safety", "depositReturned", "text"] as const) fd.set(k, String(d[k]));
    if (d.consent) fd.set("consent", "on");
    fd.set("proof", proof);
    const problem = await postReview(pgId, fd);
    if (problem) {
      setState("idle");
      return setError(problem);
    }
    setState("done");
  }

  if (state === "done") {
    return (
      <div className="notice" role="status">
        <b>Review sent for checking.</b>
        <p className="small">We&apos;ll look at your proof of stay, delete it, and publish your review once it&apos;s approved. You can see its status under My reviews.</p>
      </div>
    );
  }
  const ready = stepComplete(step, draft) && state !== "sending";
  return (
    <div className="review-steps">
      <p id="step-missing" className="step-missing small" role="status">{tried && !stepComplete(step, draft) ? MISSING[step] : ""}</p>
      {/* aria-disabled, not disabled: a disabled button drops keyboard focus; the click is blocked and the hint says why. */}
      <Stepper step={step} onStepChange={(n) => { setStep(n as 1 | 2 | 3 | 4); setTried(false); }} onFinalStepCompleted={submit}
        indicator="numbers" transition={reduced ? "none" : "slide"} linear theme="light" accentColor="#10855f" frame={false} width="100%"
        nextButtonText="Next" completeButtonText={state === "sending" ? "Sending review" : "Send review"}
        nextButtonProps={{
          "aria-disabled": !ready || undefined,
          "aria-describedby": tried && !ready ? "step-missing" : undefined,
          onClick: (e) => { if (!ready) { e.preventDefault(); setTried(true); } },
        }}>
        <Step title="Rate it">
          <div className="stack">
            <Score id="food" label="Food" value={d.food} onChange={(v) => set("food", v)} />
            <Score id="cleanliness" label="Cleanliness" value={d.cleanliness} onChange={(v) => set("cleanliness", v)} />
            <Score id="safety" label="Safety" value={d.safety} onChange={(v) => set("safety", v)} />
          </div>
        </Step>
        <Step title="Deposit">
          <label>
            Did you get your deposit back?
            <select value={d.depositReturned} onChange={(e) => set("depositReturned", e.target.value as ReviewDraft["depositReturned"])}>
              <option value="">Still living here</option>
              <option value="yes">Yes, in full</option>
              <option value="no">No, or only part of it</option>
            </select>
          </label>
        </Step>
        <Step title="Your words">
          <label>
            Your review
            <textarea value={d.text} onChange={(e) => set("text", e.target.value)} minLength={20} maxLength={2000}
              placeholder="What's the food like, how clean is it, how do the owners handle problems?" />
            <span className="small muted">{d.text.trim().length < 20 ? `At least 20 characters (${d.text.trim().length} so far)` : `${d.text.length} of 2000`}</span>
          </label>
        </Step>
        <Step title="Proof">
          <div className="stack">
            <label>
              Proof you stayed here
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setProof(e.target.files?.[0] ?? null)} />
              <span className="small muted">
                {proof ? `Chosen: ${proof.name}. ` : ""}A rent receipt, rental agreement or PG ID card. JPG, PNG, WebP or PDF, up to 2 MB. Only our admin sees it, and we delete it as soon as it&apos;s checked.
              </span>
            </label>
            <label className="check">
              <input type="checkbox" checked={d.consent} onChange={(e) => set("consent", e.target.checked)} />
              <span>I lived here, and I agree to PG Finder publishing this review with my first name. See the <a href="/privacy">privacy notice</a>.</span>
            </label>
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        </Step>
      </Stepper>
    </div>
  );
}
