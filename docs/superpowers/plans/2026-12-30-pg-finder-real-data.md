# Real Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open every park. Let owners list their PG and let the admin import PGs from a CSV, everything unverified until checked.

**Architecture:**
- The park `status` column is removed.
- The owner form is a signed-in page with a server action and `useActionState`. It saves through the existing `pgInput` and `savePg`.
- The CSV import is an admin page with a preview step, then an import step. A small parser and grouper in `src/lib/importCsv.ts` do the work.
- New PGs carry `source` and `submittedBy`.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle + PGlite, zod 4, MapLibre, vitest.

**Spec:** docs/superpowers/specs/2026-12-30-pg-finder-real-data-design.md

## Global Constraints

- No new dependencies. Zero cost. Read `node_modules/next/dist/docs/` before Next-specific code.
- Nothing new is public until verified. Search, pins and counts keep using `verifiedAt IS NOT NULL`.
- Owner phone hidden unless "Show my number on the listing" is ticked (default unticked).
- Copy, exact:
  - "Own a PG near here? List it"
  - "Own a PG? List it free"
  - "List your PG"
  - "Thanks. We'll check {name} and it appears once verified, usually within a few days."
  - "You've sent 3 listings today. Try again tomorrow."
  - "Already listed"
  - "Nothing waiting."
  - "Waiting for a check"
  - "Listed by an owner ({email})"
  - "Imported"
- CSV columns, exact order: `name,address,lat,lng,gender,deposit,notice_days,owner_phone,phone_public,sharing,rent,free_beds,food,rules`. Limits: 100 PGs, 200 KB.

## Review Focus

1. A long owner form with one bad field keeps every typed value after the error, including room rows and the pin.
2. A CSV with quoted commas, quoted newlines, a BOM, Windows line endings or a blank trailing line parses correctly.
3. Importing the same CSV twice imports nothing the second time; those PGs show as "Already listed".
4. "Delete my data" removes the account's unverified listings (and their rooms) but keeps verified ones with `submittedBy` cleared.
5. An empty park (no PGs at all) shows the waitlist and the list link, never a blank page. Filters on an empty park still show "No PGs match these filters".

---

### Task 1: Every park open

**Files:**
- Modify:
  - `src/db/schema.ts` (drop `techPark.status`);
  - `src/db/seed.ts`;
  - `src/lib/queries.ts` (`listParks`, `homePins`, `getPark`, `getPg`);
  - `src/lib/commute.ts` (`refreshCommutes`);
  - `src/lib/waitlist.ts`;
  - `src/app/page.tsx`;
  - `src/app/park/[id]/page.tsx`;
  - `src/app/privacy/page.tsx`.
- Generated: `drizzle/0002_*.sql`.
- Tests: `src/lib/queries.test.ts`, `src/lib/waitlist.test.ts`.

**Interfaces:**
- Produces:
  - `Park` without `status`;
  - `listParks()` sorted by name only;
  - `joinWaitlist` accepts any existing park.

- [ ] **Step 1: Failing tests.**
  - queries: replace "lists live parks before coming-soon ones" with "every park is listed, and getPark opens a park with no PGs":
    - `listParks()` has length 16;
    - `getPark(whitefield)` is not null;
    - `searchPgs(whitefield, {})` equals `[]`.
  - "coming-soon or unknown park gives null" becomes "unknown park gives null" (id 99999).
  - waitlist: "any park takes sign-ups": joining Infosys Electronic City (previously live) returns `{ ok: true }`.
- [ ] **Step 2:** Run `npx vitest run src/lib/queries.test.ts src/lib/waitlist.test.ts`. Expected: these tests fail.
- [ ] **Step 3: Remove status everywhere.**
  - Drop the column from the schema and seed, then run `npm run db:generate`.
  - Home: `HomeHero parks` = all parks grouped by area. Remove the Coming soon section. Below the hero add `<p>` "Own a PG? List it free" linking to `/list`.
  - Park page: remove the coming-soon branch. The unfiltered empty state shows the "No verified PGs near {park} yet" heading, `<WaitlistForm parks={[thisPark]} />` and a link "Own a PG near here? List it" to `/list?park={id}`.
  - Privacy wording per the spec.
  - Grep for `status === "live"` and `coming_soon` until only the review status remains.
- [ ] **Step 4:** Run `npx vitest run`, `npx tsc --noEmit` and `npx eslint src`. Expected: all pass, clean.
- [ ] **Step 5:** Restart the dev server so the migration runs. CDP check:
  - home lists 16 parks;
  - `/park/{ITPL Whitefield}` shows the waitlist and the list link;
  - `/park/{Infosys}` is unchanged.
- [ ] **Step 6:** Commit "Every park open: no coming-soon status, empty parks offer the waitlist and listing".

### Task 2: Owner listing

**Files:**
- Modify:
  - `src/db/schema.ts` (pg `source` enum `["admin","owner","import"]` default `"admin"`; `submittedBy` text, nullable, references `user.id` on delete set null);
  - `src/lib/reviews.ts` (`deleteUserData`);
  - `src/app/privacy/page.tsx`;
  - `src/lib/admin.ts` (`savePg` takes optional `extra: { source, submittedBy }` for inserts).
- Create:
  - `src/lib/listings.ts`, `src/lib/listings.test.ts`;
  - `src/app/list/page.tsx`, `src/app/list/actions.ts`;
  - `src/components/ListingForm.tsx`;
  - `src/components/PinPicker.tsx`.
- Generated: `drizzle/0003_*.sql`.

**Interfaces:**
- Produces:
  - `submitListing(userId: string, fd: FormData): Promise<{ ok: true; name: string } | { error: string }>`;
  - `LISTING_LIMIT = 3`;
  - `savePg(id, input, extra?)`.

- [ ] **Step 1: Failing tests in `listings.test.ts`.**
  - "a listing is saved unverified, marked as the owner's":
    - verifiedAt null, source "owner", submittedBy = user;
    - rooms saved;
    - Google fields null even if sent.
  - "the fourth listing in a day is refused" returns `{ error: "You've sent 3 listings today. Try again tomorrow." }`.
  - "a listing needs the owner's confirmation": without `confirm=on` it errors.
  - "the owner's number stays hidden unless they tick to show it": `phonePublic` is false by default.
  - In `reviews.test.ts`: "deleting your data removes your unverified listings and keeps verified ones":
    - the unverified PG is gone, and so are its rooms;
    - the verified one remains with `submittedBy` null.
- [ ] **Step 2:** Run those files. Expected: they fail (module missing, or assertions).
- [ ] **Step 3: Implement.**
  - Columns, then `db:generate`.
  - `submitListing`: `pgInput.safeParse({ ...pgFormValues(fd), onlineRating: "", onlineCount: "", onlineSummary: "" })`. Error messages come from the first issue, as the admin action formats them. Then confirm, then the limit (count pg rows with `submittedBy` in the last 24h), then `savePg(null, data, { source: "owner", submittedBy })`, then `refreshCommutes({ pgId })`.
  - `deleteUserData`: delete pg rows where `submittedBy = user` and `verifiedAt IS NULL` before deleting the user.
- [ ] **Step 4:** Run the tests. Expected: they pass.
- [ ] **Step 5: UI.**
  - `/list`:
    - `requireUser("/list")`;
    - title "List your PG";
    - one line of intro: free, checked before it appears.
  - `ListingForm` (client):
    - `useActionState(submitListingAction, { values: {} })`. The action returns `{ error, values }` (all form fields as strings) or `{ done: name }`.
    - The form remounts with `key` on each error and fills `defaultValue` from `values`, so nothing typed is lost.
  - `PinPicker` (client):
    - MapLibre map centred on the selected park. Tap places or moves a marker.
    - Visible Latitude and Longitude inputs (name `lat`/`lng`) under the map, labelled "or paste coordinates from Google Maps". A tap fills them; typing moves the marker.
  - Park select grouped by area, preset from `?park=`, controlling the map centre.
  - Privacy page: add "Listings: what owners send us, kept while listed; unverified listings are deleted with your account."
- [ ] **Step 6:** Run vitest, tsc and eslint. CDP check:
  - signed out → redirected to sign in;
  - signed in → submit with a bad phone → error shown and all fields kept;
  - fix it → thanks message;
  - the PG is not on the park page;
  - delete the test PG.
- [ ] **Step 7:** Commit "Owners can list their PG; listings stay hidden until checked".

### Task 3: Spreadsheet import

**Files:**
- Create:
  - `src/lib/importCsv.ts`, `src/lib/importCsv.test.ts`;
  - `src/app/admin/import/page.tsx`;
  - `src/components/ImportForm.tsx`.
- Modify:
  - `src/app/admin/actions.ts` (`importAction`);
  - `src/app/admin/layout.tsx` or the admin page (link "Import a spreadsheet").

**Interfaces:**
- Consumes: `savePg(id, input, extra)` from Task 2.
- Produces:
  - `parseCsv(text: string): string[][]`;
  - `previewImport(text: string): Promise<{ rows: ImportRow[]; error?: string }>`, where `ImportRow = { line: number; name: string; status: "ready" | "error" | "duplicate"; message?: string; input?: PgInput }`;
  - `runImport(text: string): Promise<{ imported: number }>`.

- [ ] **Step 1: Failing tests.**
  - "parses quoted commas, quotes and newlines, BOM and CRLF": `parseCsv('\uFEFFa,"b,c","d ""e"""\r\n"f\ng",h\r\n\r\n')` equals `[["a","b,c",'d "e"'],["f\ng","h"]]`.
  - "rows with the same name and address become one PG with its rooms":
    - 2 rows, sharing 2 and 3 → 1 ready PG with 2 rooms;
    - name match ignores case and extra spaces.
  - "a bad row is reported with its line number":
    - lat 14 → status error, line 3;
    - message contains "Bengaluru".
  - "a missing or misordered header is refused": the error names the expected header.
  - "more than 100 PGs is refused".
  - "importing twice skips what's already listed":
    - after `runImport`, `previewImport` of the same text shows every row as "duplicate";
    - `runImport` again returns `{ imported: 0 }`.
  - "imported PGs are unverified and marked as imported".
- [ ] **Step 2:** Run the tests. Expected: they fail.
- [ ] **Step 3: Implement.**
  - **Parser:** a character loop with a quote state; strip the BOM; drop blank lines.
  - **Grouping:** key = name and address lowercased with whitespace collapsed. Validate each group through `pgInput`, with `phone_public` "yes"/"true"/"1" read as true and the Google fields blank.
  - **Duplicates:** compare against existing pg rows with the same key.
  - **`runImport`:** recompute the preview; save only "ready" rows with `source: "import"`; then `refreshCommutes({ pgId })` for each.
- [ ] **Step 4:** Run the tests. Expected: they pass.
- [ ] **Step 5: UI.**
  - `/admin/import`:
    - a file input (`accept=".csv,text/csv"`);
    - a "Download the template" link (a data URL with the header and an "Example PG" row);
    - a "Preview" button.
  - The action reads the file text (200 KB cap, "That file is over 200 KB.") and returns the preview.
  - The preview table shows Line, Name and Status ("Ready", "Already listed" or the error message).
  - An "Import {n} PGs" button re-sends the same text in a hidden field, with `intent=import`. Afterwards: "Imported {n} PGs. They're waiting for a check."
- [ ] **Step 6:** Run vitest, tsc and eslint. CDP check: upload a 2-PG CSV (one bad row) → preview → import 1 → it appears under the admin PGs, unverified. Delete the test PG.
- [ ] **Step 7:** Commit "Admin can import PGs from a spreadsheet, unverified until checked".

### Task 4: Waiting for a check

**Files:**
- Modify:
  - `src/lib/admin.ts` (`waitingPgs()`);
  - `src/app/admin/page.tsx`;
  - `src/app/admin/pg/[id]/page.tsx`.
- Test: `src/lib/admin.test.ts`.

**Interfaces:**
- Produces: `waitingPgs(): Promise<{ id: number; name: string; source: "admin" | "owner" | "import"; createdAt: Date }[]>`, unverified, newest first.

- [ ] **Step 1: Failing test.** "unverified PGs wait for a check, newest first": two unverified PGs come back newest first; verified ones don't appear.
- [ ] **Step 2:** Run it. Expected: it fails.
- [ ] **Step 3: Implement and render.**
  - "Waiting for a check" goes at the top of the admin page. Each row shows the name (linked), the source as Owner, Import or Admin, and the date. When there are none: "Nothing waiting."
  - The edit page shows "Listed by an owner ({email})" for owner PGs (join `user` on `submittedBy`) and "Imported" for imported PGs.
- [ ] **Step 4:** Run vitest, tsc and eslint. CDP check: the admin page shows the empty state.
- [ ] **Step 5:** Commit "Admin sees new listings waiting for a check".
