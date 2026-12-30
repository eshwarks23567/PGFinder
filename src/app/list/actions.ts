"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { refreshCommutes } from "@/lib/commute";
import { currentUser } from "@/auth";
import { submitListing } from "@/lib/listings";

export type ListingState = { attempt: number; error?: string; values?: Record<string, string>; done?: string };

/** The owner form's action: on an error it hands back what was typed, so the form can refill itself. */
export async function submitListingAction(prev: ListingState, fd: FormData): Promise<ListingState> {
  const u = await currentUser();
  if (!u) return { attempt: prev.attempt + 1, error: "Sign in to list a PG." };
  const r = await submitListing(u.id, fd);
  if ("error" in r) {
    const values = Object.fromEntries([...fd.entries()].filter(([k, v]) => typeof v === "string" && !k.startsWith("$")).map(([k, v]) => [k, v as string]));
    return { attempt: prev.attempt + 1, error: r.error, values };
  }
  after(() => refreshCommutes({ pgId: r.id })); // can take seconds per park; the owner needn't wait
  revalidatePath("/admin");
  return { attempt: prev.attempt + 1, done: r.name };
}
