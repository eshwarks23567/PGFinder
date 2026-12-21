"use client";
import { useState } from "react";

export function ContactButtons({ pgId, ownerListed }: { pgId: number; ownerListed: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function contact(channel: "call" | "whatsapp") {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/pgs/${pgId}/leads`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Couldn't open the contact. Try again.");
    window.location.href = data.url;
  }

  return (
    <div className="contact-bar no-print">
      <div className="wrap">
        <button className="btn" disabled={busy} onClick={() => contact("call")}>Call</button>
        <button className="btn secondary" disabled={busy} onClick={() => contact("whatsapp")}>WhatsApp</button>
        {error ? <p className="note error" role="alert">{error}</p>
          : !ownerListed && <p className="note">The owner hasn&apos;t shared their number yet. We&apos;ll pass your message on.</p>}
      </div>
    </div>
  );
}
