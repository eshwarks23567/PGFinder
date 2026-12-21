"use client";
import { useState } from "react";

function Score({ name, label }: { name: string; label: string }) {
  return (
    <label>
      {label}
      <select name={name} required defaultValue="">
        <option value="" disabled>Choose</option>
        <option value="5">5, excellent</option>
        <option value="4">4, good</option>
        <option value="3">3, okay</option>
        <option value="2">2, poor</option>
        <option value="1">1, very poor</option>
      </select>
    </label>
  );
}

export function ReviewForm({ pgId }: { pgId: number }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    setError("");
    const res = await fetch(`/api/pgs/${pgId}/reviews`, { method: "POST", body: new FormData(e.currentTarget) });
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
    <form className="stack" onSubmit={submit}>
      <Score name="food" label="Food" />
      <Score name="cleanliness" label="Cleanliness" />
      <Score name="safety" label="Safety" />
      <label>
        Did you get your deposit back?
        <select name="depositReturned" defaultValue="">
          <option value="">Still living here</option>
          <option value="yes">Yes, in full</option>
          <option value="no">No, or only part of it</option>
        </select>
      </label>
      <label>
        Your review
        <textarea name="text" required minLength={20} maxLength={2000} placeholder="What's the food like, how clean is it, how do the owners handle problems?" />
      </label>
      <label>
        Proof you stayed here
        <input name="proof" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" />
        <span className="small muted">A rent receipt, rental agreement or PG ID card. JPG, PNG, WebP or PDF, up to 2 MB. Only our admin sees it, and we delete it as soon as it&apos;s checked.</span>
      </label>
      <label className="check">
        <input name="consent" type="checkbox" required />
        <span>I lived here, and I agree to PG Finder publishing this review with my first name. See the <a href="/privacy">privacy notice</a>.</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending review" : "Send review"}</button>
    </form>
  );
}
