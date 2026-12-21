# PG Finder UI v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Filter and sort chips, listing cards, a list/map toggle on the park page; sticky price bar, rating line, key facts and score bars on the PG page.

**Architecture:** Server components read URL params; chips are plain links built by one pure helper. Sorting happens in `searchPgs` after ranking. `PgMap` is generalised to take a list of pins so the park map and PG map share it.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle, MapLibre, vitest.

**Spec:** docs/superpowers/specs/2026-12-22-pg-finder-ui-v2-design.md

## Global Constraints
- Chips work without JavaScript (links). Budget chips: 8000, 10000, 12000, one at a time.
- Colours, Archivo, meter unchanged. Home, review form, sign-in, admin untouched.
- Use Edit/Write (not PowerShell Get-Content) on files containing ₹ or ★.
- Work on branch `ui-v2`.

## Review Focus
- Chip toggling keeps the other params (sort, gender) and drops `view`'s neighbours correctly.
- Unknown `sort` or `view` values fall back to defaults, never 500.
- Sort by commute puts PGs with no commute time last.
- PG with no reviews: no rating line, no bars; with only a Google rating: Google line.
- Contact bar without rooms shows no price.

### Task 1: Logic (TDD)
**Files:** `src/lib/chips.ts` (new), `src/lib/chips.test.ts` (new), `src/lib/format.ts`, `src/lib/format.test.ts`, `src/lib/queries.ts`, `src/lib/queries.test.ts`
**Produces:**
- `toggleParam(params: Record<string, string | undefined>, key: string, value: string): string` returns `?a=1&b=2` (or `?` stripped to `""` when empty); sets key, or removes it when it already equals value. Always drops `view`.
- `shortRupees(n: number): string`: 8500 → `₹8.5k`, 12000 → `₹12k`.
- `Filters.sort?: "commute" | "rent"`, parsed from `sort`; `searchPgs` orders by am minutes (nulls last) or rent; `SearchResult` gains `lat`, `lng`.
Tests: toggle on/off/keeps others/drops view; shortRupees cases; sort=commute ascending with nulls last, sort=rent ascending, bad sort → undefined.

### Task 2: Park page
**Files:** `src/app/park/[id]/page.tsx`, `src/components/PgMap.tsx`, `src/app/globals.css`
Chip row, sort row, `More filters` details with the existing form, cards (rating top right), `?view=map` renders `PgMap` with price pins and popups, floating Map/List link.

### Task 3: PG page
**Files:** `src/app/pg/[id]/page.tsx`, `src/components/ContactButtons.tsx`, `src/app/globals.css`
Rating line linking `#reviews`, key facts strip (for, deposit, notice, food; Terms keeps only rules), score bars, `fromRent` in the contact bar.

### Final
tsc, lint, full suite with server idle, screenshots at 500 px, one fresh reviewer, then offer merge.
