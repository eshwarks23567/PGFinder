"use client";
import { useState } from "react";
import Stepper, { Step } from "./reactbits/Stepper";
import { stepComplete, type ReviewDraft } from "@/lib/reviewSteps";

type ScoreKey = "food" | "cleanliness" | "safety";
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
  const draft: ReviewDraft = { ...d, proof: proof !== null };
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit() {
    if (!proof || state === "sending") return;
    setState("sending");
    setError("");
    const fd = new FormData();
    for (const k of ["food", "cleanliness", "safety", "depositReturned", "text"] as const) fd.set(k, String(d[k]));
    if (d.consent) fd.set("consent", "on");
    fd.set("proof", proof);
    const res = await fetch(`/api/pgs/${pgId}/reviews`, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState("idle");
      return setError(data.error ?? "Your review couldn't be sent. Try again.");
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
  return (
    <div className="review-steps">
      <Stepper step={step} onStepChange={(n) => setStep(n as 1 | 2 | 3 | 4)} onFinalStepCompleted={submit}
        indicator="numbers" transition="slide" linear theme="light" accentColor="#10855f" frame={false} width="100%"
        nextButtonText="Next" completeButtonText={state === "sending" ? "Sending review" : "Send review"}
        nextButtonProps={{ disabled: !stepComplete(step, draft) || state === "sending" }}>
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
