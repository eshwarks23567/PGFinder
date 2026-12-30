"use client";
import { useActionState } from "react";
import { importAction, type ImportState } from "@/app/admin/actions";

const LABEL = { ready: "Ready", duplicate: "Already listed" } as const;

export function ImportForm() {
  const [state, action, pending] = useActionState(importAction, {} as ImportState);
  if (state.imported !== undefined) {
    return <p className="notice" role="status">Imported {state.imported} {state.imported === 1 ? "PG" : "PGs"}. They&apos;re waiting for a check.</p>;
  }
  const ready = state.rows?.filter((r) => r.status === "ready").length ?? 0;
  return (
    <div className="stack">
      <form action={action} className="stack">
        <label>CSV file<input type="file" name="file" accept=".csv,text/csv" required /></label>
        <button className="btn secondary" type="submit" disabled={pending}>{pending ? "Checking…" : "Preview"}</button>
      </form>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.rows && state.rows.length > 0 && (
        <>
          <table>
            <thead><tr><th className="num">Row</th><th>Name</th><th>Status</th></tr></thead>
            <tbody>{state.rows.map((r) => (
              <tr key={r.row}><td className="num">{r.row}</td><td>{r.name}</td>
                <td className={r.status === "error" ? "error small" : "small"}>{r.status === "error" ? r.message : LABEL[r.status]}</td></tr>
            ))}</tbody>
          </table>
          {ready > 0 ? (
            <form action={action}>
              <input type="hidden" name="intent" value="import" />
              <input type="hidden" name="text" value={state.text} />
              <button className="btn" type="submit" disabled={pending}>{pending ? "Importing…" : `Import ${ready} ${ready === 1 ? "PG" : "PGs"}`}</button>
            </form>
          ) : <p className="muted">Nothing to import. Fix the rows above and preview again.</p>}
        </>
      )}
    </div>
  );
}
