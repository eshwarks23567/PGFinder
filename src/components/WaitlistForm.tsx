"use client";
import { useState } from "react";
import { groupByCluster } from "@/lib/format";

export function WaitlistForm({ parks }: { parks: { id: number; name: string; cluster: string }[] }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [park, setPark] = useState("");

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
    setPark(parks.find((p) => String(p.id) === fd.get("park"))?.name ?? "your park");
    setState("done");
  }

  if (state === "done") return <p className="notice" role="status">You&apos;re on the list for {park}. We&apos;ll be in touch when it launches.</p>;
  return (
    <form className="stack" onSubmit={submit}>
      <fieldset className="choice-groups">
        <legend className="sr-only">Your tech park</legend>
        {groupByCluster(parks).map(([area, list]) => (
          <fieldset key={area}>
            <legend className="area">{area}</legend>
            <div className="choices">
              {list.map((p) => (
                <label key={p.id}><input type="radio" name="park" value={p.id} required />{p.name}</label>
              ))}
            </div>
          </fieldset>
        ))}
      </fieldset>
      <label>
        Email or mobile number
        <input name="contact" required autoComplete="email" />
      </label>
      <label className="check small">
        <input name="consent" type="checkbox" required />
        <span>I agree to be contacted when PG Finder launches here. See the <a href="/privacy">privacy notice</a>.</span>
      </label>
      {error && <p className="error small" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={state === "sending"}>Tell me when it launches</button>
    </form>
  );
}
