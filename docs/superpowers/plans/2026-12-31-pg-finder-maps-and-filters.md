# Maps and filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every PG back on the maps, plus distance chips, with price chips that never empty the page.

**Architecture:** A `km` filter in `filtersSchema` narrows `searchAround` and `unconfirmedNear`; `unconfirmedNear` rows carry `lat`/`lng` again; `ResultsView` turns them into map dots and keeps the area list under price chips; `PgMap` learns dots and popups with an extra link and draws with parks alone; the home map gets OpenStreetMap dots.

**Tech Stack:** Next.js 16, React 19, MapLibre, vitest with PGlite.

**Spec:** docs/superpowers/specs/2026-12-31-pg-finder-maps-and-filters-design.md

## Global Constraints

- No guessed rents; OpenStreetMap phone numbers never reach a public page.
- `km` accepts only 1, 2 or 5.
- Tests run with `PGLITE_DIR=memory:// npx vitest run`.

## Review Focus

- A `km` value outside 1/2/5 (e.g. `km=0`, `km=abc`) is ignored, not an empty page.
- Price chip with zero checked PGs: OpenStreetMap PGs still listed, headed "Rent not known yet for these".
- Map view on a phone with no checked PGs: the map shows dots instead of nothing.
- Home with no checked PGs: the map renders with parks and dots.
- Distance chip with no PGs in range: "No PGs match these filters" with a way to clear them.

---

### Task 1: The km filter and coordinates on public rows

**Files:** Modify `src/lib/queries.ts`, `src/lib/callLeads.ts`; Test `src/lib/queries.test.ts`, `src/lib/callLeads.test.ts`

**Interfaces:** Produces `Filters.km?: number`; `unconfirmedNear(center, { gender?, km? }, limit?)` rows gain `lat`, `lng`.

- [ ] Test `filtersSchema` keeps `km` 1/2/5 and drops 0, 3, "abc".
- [ ] Test `searchPgs(infosys, { km: 1 })` returns only PGs with `distanceKm <= 1`, fewer than without.
- [ ] Test `unconfirmedNear(at, { km })` drops rows farther than km, and rows include `lat`/`lng`.
- [ ] Run them, watch them fail; implement; run the suite; commit.

### Task 2: Maps draw dots, with parks alone

**Files:** Modify `src/components/PgMap.tsx`, `src/components/HomeHero.tsx`, `src/app/page.tsx`, `src/app/globals.css`

- [ ] `Pin` gains `dot?: boolean` and `more?: { href: string; text: string }`; a dot is a small button marker; the popup shows `more` as a link.
- [ ] `PgMap` draws when there are pins or parks (not pins only), centred on whichever exists.
- [ ] Home page passes OpenStreetMap dots (`publicLeadSpots`, with a Google Maps link) and the map shows whenever there are parks.
- [ ] Check in a browser: home map with parks and dots, glide still works; commit.

### Task 3: Park and place pages: chips, map and price behaviour

**Files:** Modify `src/components/ResultsView.tsx`, `src/app/park/[id]/page.tsx`, `src/app/near/page.tsx`

- [ ] Distance chips first in the chip row; `km` counts as a filter and passes to `unconfirmedNear`.
- [ ] Map pins = price pins + dots; desktop side map and phone map view whenever there are any pins; Map/List toggle whenever there are pins.
- [ ] Area list shows under price/sharing chips, headed "Rent not known yet for these"; "Clear filters" whenever filters are on.
- [ ] Check in a browser at phone and desktop width: dots, popups, each chip, map view; run the suite; commit.
