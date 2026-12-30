# Place Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Search PGs near any typed place in Bengaluru, ranked for commuting there or for living near it.

**Architecture:**
- `src/lib/places.ts` finds places through Nominatim, with a database cache.
- `searchPgs` is split into a park wrapper around a shared `searchAround(center, f, opts)`.
- `rankPgs` gains a `near` option.
- The park page's results move into a shared `ResultsView` component, used by `/park/[id]` and the new `/near` page.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle + PGlite, zod 4, vitest.

**Spec:** docs/superpowers/specs/2026-12-30-pg-finder-place-search-design.md

## Global Constraints

- **No new dependencies.** Nominatim is called once per search, never per keystroke. Each call has `User-Agent: PG-Finder/1.0`, is limited to the Bengaluru box (lng 77.3–77.9, lat 12.7–13.3), and its results are cached for 30 days. No user data goes in the request.
- **Copy, exact:**
  - Search box: "Search any place in Bengaluru".
  - Match states: "Which {q}?" and "We couldn't find {q} in Bengaluru. Try a nearby landmark or area."
  - "Place search isn't working right now. Try again, or pick a tech park."
  - "Type at least 3 letters."
  - Results: "PGs near {label}", with the chips "Commute here" and "Live near here".
  - Cards and tags: "{d} km away", "Closest".
  - Empty state: "No verified PGs near {label} yet".
  - PG page: "Back to PGs near {label}".
- **Behaviour kept:** tech park pages behave as before, and their existing tests pass unchanged.

## Review Focus

1. A query with spaces, an ampersand or non-Latin letters (e.g. "HSR Layout & Sector 2", "ಕೋರಮಂಗಲ") round-trips through the URL, the cache key and the back link.
2. A cached empty result is reused: a second search for a place that doesn't exist makes no network call.
3. Hand-edited URL coordinates outside Bengaluru or not numbers show the "couldn't find" message, never a crash or a 10 km search around 0,0.
4. The back link from a PG opened via `/near` only rebuilds allowed keys and never points off-site.
5. Live near here with filters that leave only full rooms still lists them last, as on park pages.

---

### Task 1: Finding places

**Files:**
- Create: `src/lib/places.ts`, `src/lib/places.test.ts`.
- Modify: `src/db/schema.ts` (table `place_search`: `query` text primary key, `results` jsonb not null, `fetchedAt` timestamptz default now). Then run `npm run db:generate`.

**Interfaces:**
- Produces:
  - `type Place = { label: string; lat: number; lng: number }`;
  - `findPlaces(q: string, f = fetch): Promise<Place[] | { error: string }>`;
  - `inBengaluru(lat: number, lng: number): boolean`.

- [ ] **Step 1: Failing tests** (`f` is a `vi.fn` returning a Response):
  - "finds places in Bengaluru and remembers them":
    - two results map to `{ label: display_name shortened to its first 3 comma parts, lat, lng }`;
    - a second call makes no extra fetch;
    - the request URL includes `bounded=1` and `countrycodes=in`, and the User-Agent header is `PG-Finder/1.0`.
  - "an empty answer is remembered too": two calls, one fetch, both return `[]`.
  - "a failing service gives a clear error and isn't cached":
    - a fetch rejection and a 500 both return `{ error: "Place search isn't working right now. Try again, or pick a tech park." }`;
    - the next call fetches again.
  - "short or long queries are refused": "ab" and 101 characters give `{ error: "Type at least 3 letters." }`, with no fetch.
  - "the same place typed differently shares one cache entry": "  Koramangala " and "koramangala" make 1 fetch.
  - "inBengaluru": (12.97, 77.59) is true; (0, 0) and (19, 72.8) are false.
- [ ] **Step 2:** Run `npx vitest run src/lib/places.test.ts`. Expected: fails, module missing.
- [ ] **Step 3: Implement** with the table and `db:generate`. Results older than 30 days are refetched.
- [ ] **Step 4:** Run it. Expected: passes.
- [ ] **Step 5:** Commit "Find places in Bengaluru through OpenStreetMap, cached".

### Task 2: Searching around a point

**Files:**
- Modify:
  - `src/lib/queries.ts` (`searchAround`; `searchPgs` becomes a wrapper);
  - `src/lib/rank.ts` (`near` option, `distanceKm` on Candidate, tag "Closest");
  - `src/lib/commute.ts` (export `estimateMinutes(from, to): number`, used by `travelMinutes` too).
- Test: `src/lib/queries.test.ts`, `src/lib/rank.test.ts`.

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces:
  - `searchAround(center: { lat: number; lng: number; parkId?: number }, f: Filters, opts?: { near?: boolean }): Promise<SearchResult[]>`. With `parkId` it uses stored commutes; without, it uses estimates with `commuteSource: "estimate"`.
  - `SearchResult.distanceKm: number`.
  - `rankPgs(rows, { …, near })`.
  - `Tag` adds "Closest".

- [ ] **Step 1: Failing tests.**
  - rank:
    - "living near a place ranks the closest first and tags it": a far PG with a better rating and price vs a near PG, both with `near: true`. The near PG is first, tagged "Closest", and no "Shortest commute" tag appears.
  - queries:
    - "searching around a point finds the same PGs as the park there": `searchAround` at Infosys's coordinates without `parkId` returns the same id set as `searchPgs(infosys, {})`. Every result has `commuteSource` "estimate" and `distanceKm` > 0.
    - "living near a point puts the closest PG first": with `{ near: true }`, the first result has the smallest `distanceKm` among those with space.
    - "a point with no PGs within 10 km gives an empty list" (Whitefield coordinates).
- [ ] **Step 2:** Run the tests. Expected: they fail.
- [ ] **Step 3: Implement.**
  - Move the body of `searchPgs` into `searchAround`. For the commute part: stored rows when `parkId` is given, else `estimateMinutes(pg, center)` for am and `estimateMinutes(center, pg)` for pm.
  - Add `distanceKm = haversineKm(pg, center)` to every row.
  - `rankPgs`: when `near`, the commute part is `spread(distanceKm)` (Task 4 of better-ranking's helper) at the commute weight, and the tag measure uses `distanceKm` labelled "Closest".
- [ ] **Step 4:** Run vitest and tsc. Expected: green, with park tests unchanged.
- [ ] **Step 5:** Commit "Search and rank around any point".

### Task 3: One results view for parks and places

**Files:**
- Create: `src/components/ResultsView.tsx`.
- Modify: `src/app/park/[id]/page.tsx`, which becomes a thin wrapper.

**Interfaces:**
- Produces: `ResultsView` props:
  - `{ title: string; center: { lat; lng; label }; results: SearchResult[]; f: Filters; basePath: string; baseQuery: Record<string, string | undefined>; pgHref: (id: number, pos?: number) => string; mode?: "commute" | "live"; empty: ReactNode; rankPing: boolean }`;
  - the page keeps `recordVisit` and the waitlist empty state.

- [ ] **Step 1:** Move everything that renders the list into `ResultsView`: the chips, priority row, list or map, `DesktopMap`, cards and the estimate note. Behaviour stays unchanged.
- [ ] **Step 2:** Run vitest, tsc and eslint. CDP on `/park/1`: same order, same chips and the same hrefs (`pos` included) as before the move. Compare against a capture taken before Step 1.
- [ ] **Step 3:** Commit "Park results render through a shared ResultsView".

### Task 4: The near page, search box and back link

**Files:**
- Create: `src/app/near/page.tsx`.
- Modify:
  - `src/app/page.tsx` (search form);
  - `src/lib/chips.ts` (`backToNear(near: string | null): string | null`);
  - `src/lib/chips.test.ts`;
  - `src/app/pg/[id]/page.tsx` (back link);
  - `src/components/ResultsView.tsx` (mode chips, "{d} km away" in live mode, Commute chip hidden in live mode);
  - `src/app/privacy/page.tsx`;
  - `globals.css`.

**Interfaces:**
- Consumes: `findPlaces`, `inBengaluru` (Task 1); `searchAround` (Task 2); `ResultsView` (Task 3).

- [ ] **Step 1: Failing tests in chips.test.**
  - "backToNear keeps only allowed keys and stays on /near": `backToNear("q=HSR%20%26%20X&lat=12.9&lng=77.6&label=HSR&mode=live&evil=1")` returns `/near?q=HSR+%26+X&lat=12.9&lng=77.6&label=HSR&mode=live`.
  - `backToNear(null)` is null. With no `lat`, it is null.
- [ ] **Step 2:** Run it. Expected: it fails.
- [ ] **Step 3: Implement.**
  - `/near`:
    - parse `q`, `lat`, `lng`, `label` and `mode`. Coordinates that fail `inBengaluru` count as absent.
    - Without coordinates: `findPlaces(q)`, then 0, 1 or many, per the spec. With them: `searchAround({ lat, lng }, f, { near: mode === "live" })` into `ResultsView`.
    - `pgHref` = `/pg/{id}?near={encoded list query}`, with no `pos`.
  - PG page: `near` → back link "Back to PGs near {label}".
  - Home form above the parks list.
  - Privacy line per the spec.
- [ ] **Step 4:** Run vitest, tsc and eslint. CDP:
  - typing "Electronic City" lists PGs, with estimated minutes on each;
  - the Live near here chip shows km and "Closest";
  - opening a PG shows "Back to PGs near…", which returns to the same list and mode;
  - a nonsense query shows "couldn't find".
- [ ] **Step 5:** Commit "Search PGs near any place: commute there or live near it".
