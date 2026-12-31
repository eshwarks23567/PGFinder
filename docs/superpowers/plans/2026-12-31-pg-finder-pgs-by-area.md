# Real PGs by area Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Group the public OpenStreetMap PGs by neighbourhood, drop the "not confirmed" wording, and stop tech park pages leading with "no PGs yet".

**Architecture:** The existing Overpass query also returns neighbourhood place nodes; refresh stores the nearest one per PG in a new `call_lead.area` column. `unconfirmedNear` returns area, minutes and gender-from-name and takes the gender filter. ResultsView groups by area and moves the empty state below the section when there are no checked PGs.

**Tech Stack:** Next.js 16, Drizzle (PGlite / Neon), vitest.

**Spec:** docs/superpowers/specs/2026-12-31-pg-finder-pgs-by-area-design.md

## Global Constraints
- No phone or status on public pages. No invented rents, ratings, reviews.
- Still exactly one Overpass request per refresh, User-Agent `PG-Finder/1.0`.
- Area derived only from OpenStreetMap data; empty string when no place node exists.

## Review Focus
- A lead stored before this change (area "") must still list, under "Other areas", until the next refresh.
- "Ladies and Gents PG" must read as both, not Ladies; "Women's PG" must not read as Men.
- Deploy must refill areas once on Neon (531 existing leads) and then skip Overpass on later deploys.
- With no checked PGs and no area PGs, the old empty state (waitlist) still shows unchanged.
- Rent or sharing filter on: section hidden, "No PGs match these filters" unchanged.

---

### Task 1: Store each PG's area at refresh

**Files:** Modify `src/db/schema.ts`, `src/lib/callLeads.ts`, `scripts/refresh-leads.ts`, `package.json`; generate `drizzle/0006_*.sql`; Test `src/lib/callLeads.test.ts`

**Interfaces:** Produces `callLead.area: text, not null, default ""`; `refreshCallLeads` unchanged signature.

- [ ] Test `refresh names each PG after the nearest neighbourhood`: overpass returns SAI plus place nodes `{type:"node",id:9001,lat:12.846,lon:77.666,tags:{place:"suburb",name:"Electronic City Phase 1"}}` and a far one at 13.0,77.6 named "Hebbal"; expect `getLead("node/101").area === "Electronic City Phase 1"` and no lead row for `node/9001`.
- [ ] Run it, expect FAIL (no area column).
- [ ] Add column, `npx drizzle-kit generate`, add `node["place"~"^(suburb|neighbourhood|quarter)$"]["name"](BOX);` to QUERY, split place nodes from PG candidates, set area = nearest place name (haversineKm), include area in upsert set.
- [ ] Run, expect PASS. Whole suite green.
- [ ] refresh-leads: replace `--if-empty` with `--if-needed`: skip only when rows exist and none has area "". Update `vercel-build`.
- [ ] Commit.

### Task 2: Area, minutes and gender for public rows

**Files:** Modify `src/lib/callLeads.ts`; Test `src/lib/callLeads.test.ts`

**Interfaces:** `unconfirmedNear(center, o?: { gender?: "male" | "female" }, limit = 20)` → `{ osmId, name, address, area, km, minutes, gender: "male" | "female" | "any" | null }[]`; `nameGender(name: string): "male" | "female" | "any" | null` exported.

- [ ] Tests: `nameGender` for "Sri Sai PG for Ladies"→female, "Amulya Women's PG"→female, "GMR pg for gents"→male, "Sri Srinivasa Ladies and Gents PG"→any, "Bluebell PG"→null; `unconfirmedNear(..., {gender:"male"})` keeps male and any, drops female and null; rows carry `minutes === estimateMinutes(lead, center)` and `area`.
- [ ] Run, expect FAIL. Implement. Run, expect PASS. Commit.

### Task 3: Grouped section and empty state

**Files:** Modify `src/components/ResultsView.tsx`, `src/app/park/[id]/page.tsx`, `src/app/near/page.tsx`, `src/app/globals.css`

- [ ] Pages pass `{ gender: f.gender }` to `unconfirmedNear`; park empty-state heading becomes "None of these are verified yet" when area PGs exist.
- [ ] ResultsView: section shows unless map view or rent/sharing filter set; heading "PGs by area", grouped (`area || "Other areas"`), row shows gender label, km, "about N min", "Rent not listed yet", OSM link. When `results.length === 0` and area PGs exist: section first, then the empty block.
- [ ] Verify in browser on a scratch DB at 390px: park with no checked PGs leads with the area list; `?gender=female` filters it; `?max_rent=8000` hides it. tsc, eslint, vitest green. Commit.
