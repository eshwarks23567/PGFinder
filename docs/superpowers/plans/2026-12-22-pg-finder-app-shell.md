# PG Finder App Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** app chrome on phones, split layouts on desktop, more coming-soon parks grouped by area, view-transition motion.

**Spec:** docs/superpowers/specs/2026-12-22-pg-finder-app-shell-design.md

## Global Constraints
- No new dependencies. Icons are inline SVG; app icons come from `next/og` ImageResponse.
- Phone below 768 px, desktop from 1024 px.
- Reduced motion turns off view transitions, slides and pin drops.
- Use Edit/Write or UTF-8 Python on files with ₹ or ★.
- Branch `app-shell`.

## Review Focus
- Re-running the seed on an existing database adds missing parks once and never duplicates them or their PGs.
- Tab bar never covers the Call bar, the Map button or the last list item.
- A desktop map mounts only on desktop (no hidden MapLibre on phones).
- Morph names are unique per page (one meter and one name per PG id).
- Waitlist still requires choosing a park when the choices are grouped.

### Task 1: Parks (TDD)
`src/db/seed.ts`: `seedParks(db)` inserts parks missing by name and sets `cluster` on existing ones; `seed` calls it before its early return. `src/lib/queries.ts`: `groupByCluster<T extends { cluster: string }>(parks: T[]): [string, T[]][]` keeps first-seen order.
Tests: seeding twice keeps one row per park name; the 12 new parks are present as coming soon; Manyata's cluster becomes `North Bengaluru`; groupByCluster order.

### Task 2: Phone app shell
`TabBar` (client, usePathname, sliding pill), `TopBar` (client, back chevron on /park and /pg), `app/manifest.ts`, `app/icon.tsx`, `app/apple-icon.tsx`, viewport `viewportFit: "cover"`, appleWebApp metadata, safe-area padding.

### Task 3: Desktop layouts
Park page split with `DesktopMap` (client, matchMedia gate); PG page two columns with the contact bar as a sticky side card; home grid of park cards by area; waitlist grouped by area.

### Task 4: Motion
`<ViewTransition>` page wrappers with `nav-forward`/`nav-back`; morph of meter and name between card and PG page; result cards enter/exit/move on `filter` transitions; pin drop-in with `--i`; header and tab bar anchored; reduced-motion block.

### Final
tsc, lint, full suite, real-time screenshots at 390 and 1280, one fresh reviewer, offer merge.
