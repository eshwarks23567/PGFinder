"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/auth";
import { getDb } from "@/db";
import { pg, photo } from "@/db/schema";
import { markVerified, pgFormValues, pgInput, savePg } from "@/lib/admin";
import { addedAs, markLeadAdded, refreshCallLeads, setLeadStatus } from "@/lib/callLeads";
import { refreshCommutes } from "@/lib/commute";
import { findPlace } from "@/lib/google";
import { previewImport, runImport, type ImportRow } from "@/lib/importCsv";
import { moderateReview } from "@/lib/reviews";

// Every action re-checks admin: server actions are reachable by anyone who knows their id.
const back = (id: number | string, params: Record<string, string>) =>
  redirect(`/admin/pg/${id}?${new URLSearchParams(params)}`);
const idOf = (fd: FormData) => Number(fd.get("id")) || 0;

export async function savePgAction(fd: FormData) {
  await requireAdmin();
  const raw = String(fd.get("id"));
  const lead = raw === "new" ? String(fd.get("lead") ?? "") : "";
  // Back after saving can resubmit a cached pre-filled form.
  const existing = lead ? await addedAs(lead) : null;
  if (existing) return back(existing, { error: "This PG was already added from the call list." });
  const parsed = pgInput.safeParse(pgFormValues(fd));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    back(raw, { error: `${i.path.join(".") || "Form"}: ${i.message}`, ...(lead && { lead }) });
    return;
  }
  const id = await savePg(raw === "new" ? null : Number(raw), parsed.data);
  if (lead) await markLeadAdded(lead, id);
  await refreshCommutes({ pgId: id, force: true });
  revalidatePath("/", "layout");
  back(id, { saved: "1" });
}

export async function markVerifiedAction(fd: FormData) {
  await requireAdmin();
  await markVerified(idOf(fd));
  back(idOf(fd), { saved: "verified" });
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export async function addPhotosAction(fd: FormData) {
  await requireAdmin();
  const id = idOf(fd);
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const bad = files.find((f) => !PHOTO_TYPES.includes(f.type) || f.size > 1024 * 1024);
  if (bad) return back(id, { error: `${bad.name}: photos must be JPG, PNG or WebP, up to 1 MB each.` });
  const db = await getDb();
  for (const f of files) await db.insert(photo).values({ pgId: id, mime: f.type, data: new Uint8Array(await f.arrayBuffer()) });
  back(id, { saved: "photos" });
}

export async function deletePhotoAction(fd: FormData) {
  await requireAdmin();
  const db = await getDb();
  await db.delete(photo).where(and(eq(photo.id, Number(fd.get("photoId")) || 0), eq(photo.pgId, idOf(fd))));
  back(idOf(fd), { saved: "photos" });
}

export async function findOnGoogleAction(fd: FormData) {
  await requireAdmin();
  const id = idOf(fd);
  const db = await getDb();
  const [p] = await db.select().from(pg).where(eq(pg.id, id));
  const found = p && (await findPlace(`${p.name}, ${p.address}`, p));
  if (!found) return back(id, { error: "No Google Maps place found for this name and address." });
  await db.update(pg).set({ googlePlaceId: found.id }).where(eq(pg.id, id));
  back(id, { google: `${found.name}, ${found.address}` });
}

export async function clearGoogleAction(fd: FormData) {
  await requireAdmin();
  const db = await getDb();
  await db.update(pg).set({ googlePlaceId: null }).where(eq(pg.id, idOf(fd)));
  back(idOf(fd), { saved: "1" });
}

export async function moderateAction(fd: FormData) {
  await requireAdmin();
  const decision = fd.get("decision");
  if (decision !== "approved" && decision !== "rejected") return;
  await moderateReview(Number(fd.get("reviewId")) || 0, decision);
  revalidatePath("/admin/reviews");
}

export type ImportState = { text?: string; rows?: Omit<ImportRow, "input">[]; error?: string; imported?: number };
const MAX_BYTES = 200 * 1024;

/** Preview first (nothing saved), then import: the same text comes back in a hidden field, re-checked before saving. */
export async function importAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  await requireAdmin();
  if (fd.get("intent") === "import") {
    const { imported, ids } = await runImport(String(fd.get("text") ?? ""));
    // Up to ~18 routing calls per PG: run after the response so a big import can't time out the request.
    after(async () => { for (const pgId of ids) await refreshCommutes({ pgId }); });
    revalidatePath("/admin");
    return { imported };
  }
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file." };
  if (file.size > MAX_BYTES) return { error: "That file is over 200 KB." };
  const text = await file.text();
  const { rows, error } = await previewImport(text);
  return { text, error, rows: rows.map(({ row, name, status, message }) => ({ row, name, status, message })) };
}

const callsUrl = (fd: FormData, extra: Record<string, string> = {}) =>
  `/admin/calls?${new URLSearchParams({ park: String(fd.get("park") ?? ""), ...(fd.get("skipped") && { skipped: "1" }), ...extra })}`;

export async function refreshLeadsAction(fd: FormData) {
  await requireAdmin();
  const r = await refreshCallLeads();
  redirect(callsUrl(fd, "error" in r ? { error: r.error } : { found: `Found ${r.added} new, updated ${r.updated}.` }));
}

export async function setLeadStatusAction(fd: FormData) {
  await requireAdmin();
  await setLeadStatus(String(fd.get("osmId")), fd.get("status") === "new" ? "new" : "skipped");
  redirect(callsUrl(fd));
}
