# PGs to Call Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an admin call list of real PGs from OpenStreetMap that turns into verified listings, a script to remove the sample PGs, and an OpenStreetMap credit.

**Architecture:**
- `src/lib/callLeads.ts` fetches from Overpass and upserts rows into a `call_lead` table.
- The `/admin/calls` page lists the leads by park.
- The admin PG form takes `?lead=` to pre-fill and links the lead once the PG is saved.

**Tech Stack:** Next.js 16, Drizzle + PGlite, vitest.

**Spec:** docs/superpowers/specs/2026-12-30-pg-finder-call-list-design.md

## Global Constraints

- **Admin only.** Every action calls `requireAdmin()`.
- **One Overpass request per refresh,** with the User-Agent `PG-Finder/1.0`. No dependencies.
- **Copy, exact:**
  - "PGs to call"
  - "{n} to call near {park}"
  - "Refresh from OpenStreetMap"
  - "Found {added} new, updated {updated}."
  - "OpenStreetMap didn't answer. Try again in a minute."
  - "Add as PG"
  - "Not a PG"
  - "No phone listed"
  - "No address in OpenStreetMap"
  - "Show skipped"
  - "Some listings found via OpenStreetMap"

## Review Focus

1. A refresh after some leads were added or skipped keeps their status.
2. An OpenStreetMap phone like "+91 80 1234 5678" (a landline) or "098450 12345, 080 2345 6789" doesn't break the form pre-fill. Only a valid Indian mobile number fills the owner's mobile.
3. Opening `/admin/pg/new?lead=junk` shows an empty form, never a crash.
4. Deleting a PG made from a lead doesn't break the lead (its `pgId` is set to null).

---

### Task 1: Leads from OpenStreetMap

**Files:**
- Create: `src/lib/callLeads.ts`, `src/lib/callLeads.test.ts`.
- Modify: `src/db/schema.ts` (`call_lead`). Then run `db:generate`.

**Interfaces:**
- Produces:
  - `refreshCallLeads(f = fetch): Promise<{ added: number; updated: number } | { error: string }>`;
  - `leadsNear(parkId: number, o?: { skipped?: boolean }): Promise<(CallLead & { km: number })[]>`;
  - `setLeadStatus(osmId: string, status: "skipped" | "new"): Promise<void>`;
  - `markLeadAdded(osmId: string, pgId: number): Promise<void>`;
  - `getLead(osmId: string): Promise<CallLead | null>`.

- [ ] **Step 1: Failing tests.** `f` returns an Overpass JSON body with:
  - a node "Sri Sai PG for Ladies" with a phone and address tags;
  - a way "Govt Engineering College Hostel" that has a center;
  - a node with no name;
  - a node "Zolo Stay Co-living".

  Tests:
  - "refresh keeps PGs and drops colleges and unnamed places":
    - returns `{ added: 2, updated: 0 }`;
    - the address is built from the addr tags;
    - the way's position comes from its center.
  - "a second refresh updates details but keeps status":
    - mark one lead skipped;
    - refresh with a changed phone;
    - result `{ added: 0, updated: 2 }`; the phone is updated and the status is still skipped.
  - "leadsNear lists new leads within 10 km of the park, nearest first, and skipped only on request".
  - "an Overpass failure is an error": a rejection and a 504 both return the error copy.
  - "markLeadAdded links the PG".
- [ ] **Step 2:** Run `npx vitest run src/lib/callLeads.test.ts`. Expected: fails.
- [ ] **Step 3: Implement.** Use the Overpass QL from the spec, with the exclusion regex.
- [ ] **Step 4:** Run it. Expected: passes.
- [ ] **Step 5:** Commit "PGs to call: leads from OpenStreetMap".

### Task 2: Admin page, pre-fill, removal script, credit

**Files:**
- Create: `src/app/admin/calls/page.tsx`, `scripts/remove-samples.ts`.
- Modify:
  - `src/app/admin/actions.ts` (`refreshLeadsAction`, `skipLeadAction`; `savePgAction` links `lead`);
  - `src/app/admin/pg/[id]/page.tsx` (`?lead=` pre-fill, hidden lead field);
  - `src/app/admin/layout.tsx` (nav);
  - `src/app/layout.tsx` (footer credit);
  - `package.json` (`samples:remove`);
  - `src/lib/admin.ts` (`removeSamples(): Promise<number>`);
  - `src/lib/admin.test.ts`.

**Interfaces:**
- Consumes: Task 1's functions.

- [ ] **Step 1: Failing test.** "removeSamples deletes only the Sample PGs": after seeding and adding a PG named "Real PG", `removeSamples()` returns 8 and "Real PG" remains.
- [ ] **Step 2:** Run it. Expected: fails.
- [ ] **Step 3: Implement.**
  - `removeSamples` deletes rows matching `^Sample PG \d+$`.
  - The script calls it and prints "Removed {n} sample PGs."
  - The page, actions, pre-fill and credit follow the spec. The pre-fill uses `normalizeIndianPhone` on each comma- or semicolon-separated part and takes the first valid mobile.
- [ ] **Step 4:** Run vitest, tsc and eslint. CDP as admin:
  - `/admin/calls` → Refresh (one real Overpass call) → rows near Infosys;
  - "Not a PG" on one → it disappears;
  - "Add as PG" on one → the form is pre-filled → don't save;
  - `/admin/pg/new?lead=junk` → an empty form.

  Leave the database as found, apart from the leads.
- [ ] **Step 5:** Commit "Admin call list, add-as-PG pre-fill, sample removal script, OpenStreetMap credit".
