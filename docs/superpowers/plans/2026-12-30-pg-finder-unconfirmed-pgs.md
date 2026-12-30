# Unconfirmed PGs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Show real OpenStreetMap PGs, unconfirmed and without invented details, under park and place results; remove the samples.
**Architecture:** `unconfirmedNear()` in `src/lib/callLeads.ts` returns public-safe fields only; `ResultsView` renders them in an extra section when given the `unconfirmed` prop; both result pages pass it.
**Tech Stack:** Next.js 16, Drizzle + PGlite, vitest.
**Spec:** docs/superpowers/specs/2026-12-30-pg-finder-unconfirmed-pgs-design.md

## Global Constraints
- Public data never includes `phone`, `status` or `pgId`.
- Copy, exact: "Other PGs nearby, not confirmed yet"; "Found on OpenStreetMap. We haven't checked their rent, rooms or food, so call or visit before you decide."; "{d} km away"; "See on OpenStreetMap".

## Review Focus
1. A skipped or added lead never appears publicly.
2. A lead's phone never reaches the page (returned objects have no phone key).
3. With no leads (production before a refresh) nothing extra renders.

---

### Task 1: Unconfirmed PGs under results, samples removed

**Files:** Modify `src/lib/callLeads.ts`, `src/lib/callLeads.test.ts`, `src/components/ResultsView.tsx`, `src/app/park/[id]/page.tsx`, `src/app/near/page.tsx`, `src/app/globals.css`.

**Interfaces:** Produces `unconfirmedNear(center: { lat: number; lng: number }, limit = 20): Promise<{ osmId: string; name: string; address: string; km: number }[]>`.

- [ ] Step 1: Failing test "unconfirmedNear lists PGs still to call, nearest first, without phones": seeds leads (one skipped, one added, one 15 km away, one with a phone); expects only the new ones within 10 km, nearest first, limit respected, and `Object.keys(row)` equal to `["osmId","name","address","km"]`.
- [ ] Step 2: Run `npx vitest run src/lib/callLeads.test.ts`. Expected: fails (not a function).
- [ ] Step 3: Implement; `leadsNear` and `unconfirmedNear` share one distance filter.
- [ ] Step 4: Run it. Expected: passes. Then add the `unconfirmed` prop and section to `ResultsView` (list view only), pass it from both pages, add CSS.
- [ ] Step 5: tsc, eslint, full suite. Stop the dev server, `npm run samples:remove`, restart. CDP: `/park/{Infosys}` and `/near?q=…` show the section with real names and no phone; after removal the park page shows the empty state plus the section.
- [ ] Step 6: Commit "Real PGs from OpenStreetMap shown as not confirmed yet".
