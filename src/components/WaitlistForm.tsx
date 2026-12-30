"use client";
import { useState } from "react";

/** Sign-up for one park: tells the person when its first PG is verified. */
export function WaitlistForm({ park }: { park: { id: number; name: string } }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    const res = await fetch("/api/waitlist", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contact: fd.get("contact"), techParkId: fd.get("park"), consent: fd.get("consent") === "on" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState("idle");
      return setError(data.error ?? "Couldn't add you. Try again.");
    }
    setState("done");
  }

  if (state === "done") return <p className="notice" role="status">You&apos;re on the list. We&apos;ll tell you when the first PG near {park.name} is verified.</p>;
  return (
    <form className="stack" onSubmit={submit}>
      <input type="hidden" name="park" value={park.id} />
      <label>
        Email or mobile number
        <input name="contact" required autoComplete="email" />
      </label>
      <label className="check small">
        <input name="consent" type="checkbox" required />
        <span>I agree to be contacted when PGs near {park.name} are listed. See the <a href="/privacy">privacy notice</a>.</span>
      </label>
      {error && <p className="error small" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={state === "sending"}>Tell me when PGs are listed</button>
    </form>
  );
}
