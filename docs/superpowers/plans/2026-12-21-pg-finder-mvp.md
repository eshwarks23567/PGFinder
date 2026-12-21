# PG Finder MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-first web app where people pick a Bengaluru tech park and budget, see PGs ranked by commute and reputation, and call or WhatsApp the owner; plus a one-person admin.

**Architecture:** One Next.js app (pages, route handlers, server actions). Drizzle over Postgres: Supabase in prod via `DATABASE_URL`, in-process PGlite locally and in tests. Commute times come from TomTom → OpenRouteService → straight-line estimate, computed by a script (GitHub Actions weekly) and on admin save.

**Tech Stack:** Node 22, Next.js 16.5, React 19.3, TypeScript, Drizzle ORM 0.45 + drizzle-kit 0.31, @electric-sql/pglite 0.6, postgres (postgres.js) 4.3, next-auth 5 beta (`next-auth@beta`), zod 4, maplibre-gl 6 with OpenFreeMap, qrcode 1.5, vitest 5, tsx.

**Spec:** `docs/superpowers/specs/2026-12-21-pg-finder-design.md`

## Global Constraints

- Zero running cost: free tiers only; every external key optional; app runs with no keys or accounts (`npm run dev` after `npm run seed`).
- No PostGIS, no object storage: lat/lng columns; photos and proofs as `bytea`.
- Copy, exactly: "Verified N days ago" ("Verified today" when N = 0), "No reviews yet", "Google rating", "estimated", "commute pending", "Online reputation (unverified)", "Reviews from Google", "Coming soon".
- Owner phone is never sent to the browser unless `phone_public`; otherwise call/WhatsApp go to `ADMIN_PHONE`.
- Google review content is never stored or cached; only `google_place_id` is stored.
- Proof-of-stay files are admin-only and set to NULL on approve or reject.
- Every write validated with zod; uploads checked server-side (proof: image/jpeg, image/png, image/webp, application/pdf ≤ 2 MB; photos: jpeg/png/webp ≤ 1 MB).
- Next 16: route `params`/`searchParams` are Promises; middleware file is `src/proxy.ts` exporting `proxy`.
- UI work: invoke `frontend-design:frontend-design` before the first page task (Task 5) and follow it; mobile-first at 375 px.

## Review Focus

1. Filters that match nothing (no rooms, all over budget, junk `max_rent=abc`) → empty state, never a 500. Test in Task 4.
2. A routing provider errors, times out or hits quota → fall through to the next source, keep old rows on total failure. Test in Task 3.
3. Owner phones typed as "+91 98450 12345", "098450-12345", "9845012345" → one wa.me/tel form `919845012345`. Test in Task 5.
4. A user reviews the same PG twice → "You've already reviewed this PG", not a 500. Test in Task 6.
5. Proof upload with wrong type or over 2 MB → 400 with a readable message, nothing stored. Test in Task 6.

---

### Task 1: Project, schema, database client, seed

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `drizzle.config.ts`, `.env.example`, `.gitignore`
- Create: `src/db/schema.ts`, `src/db/index.ts`, `src/db/seed.ts`, `scripts/seed.ts`, `drizzle/` (generated)
- Test: `src/db/db.test.ts`

**Interfaces:**
- Produces: tables from the spec's data model as Drizzle exports `techPark, pg, room, photo, commute, user, review, waitlist, lead, visit` (camelCase columns, e.g. `pg.phonePublic`, `pg.onlineRating`, `pg.googlePlaceId`, `review.proof`). Ids are `serial` except `user.id` (text, the email lowercased).
- Produces: `getDb(): Promise<Db>` in `src/db/index.ts`. Uses postgres.js when `DATABASE_URL` is set; otherwise PGlite at `PGLITE_DIR` (default `./.pglite`), cached on `globalThis`, running `migrate()` from `./drizzle` on first call.
- Produces: `seed(db: Db): Promise<void>` in `src/db/seed.ts`: parks (Electronic City cluster live: Infosys EC 12.8456,77.6603; Wipro EC 12.8399,77.6770; Electronic City Phase 1 12.8487,77.6625; Electronic City Phase 2 12.8335,77.6785. Coming soon: ORR / RMZ Ecospace 12.9260,77.6810; Whitefield / ITPL 12.9857,77.7370; Manyata Tech Park 13.0475,77.6210), 8 PGs named "Sample PG 1"… within 4 km of Infosys EC with mixed gender, 1–3 rooms each, 3 with `phonePublic`, 4 with online rating/summary, 2 with approved sample reviews. Refuses to run when `DATABASE_URL` is set.

- [ ] **Step 1:** `npx create-next-app@16.5 . --ts --app --src-dir --eslint --no-tailwind --import-alias "@/*" --use-npm`, then `npm i drizzle-orm @electric-sql/pglite postgres next-auth@beta zod maplibre-gl qrcode` and `npm i -D drizzle-kit vitest tsx @types/qrcode`. Scripts: `test: vitest run`, `seed: tsx scripts/seed.ts`, `commute: tsx scripts/commute.ts`, `db:generate: drizzle-kit generate`, `db:migrate: drizzle-kit migrate`. `vitest.config.ts` sets `env: { PGLITE_DIR: "memory://" }` and the `@` alias. `.gitignore` adds `.pglite`, `.env*` except `.env.example`.
- [ ] **Step 2: Write the failing test** `src/db/db.test.ts`: `seed(await getDb())`, then assert 4 live parks, 3 coming_soon, 8 PGs, every PG has ≥ 1 room.
- [ ] **Step 3:** Run `npm test` → FAIL (modules missing).
- [ ] **Step 4:** Write schema, `npm run db:generate`, write `getDb` and `seed`.
- [ ] **Step 5:** Run `npm test` → PASS. Run `npm run seed` → creates `.pglite`.
- [ ] **Step 6:** Commit `feat: schema, db client, local seed`.

### Task 2: Ranking

**Files:** Create `src/lib/rank.ts`; Test `src/lib/rank.test.ts`

**Interfaces:**
- Produces:
```ts
type Candidate = { id: number; rent: number; amMinutes: number | null; pmMinutes: number | null;
  verifiedAvg: number | null; onlineRating: number | null };
type RatingLabel = { kind: "verified" | "google" | "none"; value: number | null };
type Ranked<T extends Candidate> = T & { score: number; ratingLabel: RatingLabel };
function rankPgs<T extends Candidate>(rows: T[], maxRent?: number): Ranked<T>[]; // sorted desc by score
```
- Formula (spec): commute = 1 − min(avg of non-null am/pm, 90)/90, 0.5 when both null; budget_fit = (maxRent − rent)/maxRent, or min-max across rows (cheapest = 1, all equal = 1) without maxRent; rating = (verifiedAvg − 1)/4, else (onlineRating − 1)/4, else 0.5; score = 0.4·commute + 0.3·budget + 0.3·rating.

- [ ] **Step 1: Write the failing tests:** (a) am 30, pm 30, rent 8000, max 10000, verifiedAvg 5 → score ≈ 0.4·(2/3) + 0.3·0.2 + 0.3·1 = 0.6267 (toBeCloseTo 4); (b) verifiedAvg null, onlineRating 4 → ratingLabel `{kind:"google", value:4}`, rating part 0.75; (c) both null → `{kind:"none", value:null}`, rating 0.5; (d) verifiedAvg wins over onlineRating; (e) no maxRent, rents 6000/9000 → cheaper gets budget 1, other 0; (f) commute 120 min clamps to 0; (g) both commutes null → commute 0.5; (h) output sorted by score desc.
- [ ] **Step 2:** `npm test -- rank` → FAIL.
- [ ] **Step 3:** Implement `rankPgs`.
- [ ] **Step 4:** `npm test -- rank` → PASS.
- [ ] **Step 5:** Commit `feat: ranking formula`.

### Task 3: Commute times

**Files:** Create `src/lib/commute.ts`, `scripts/commute.ts`, `.github/workflows/commute.yml`; Test `src/lib/commute.test.ts`

**Interfaces:**
- Produces:
```ts
type LatLng = { lat: number; lng: number };
type Source = "tomtom" | "ors" | "estimate";
function haversineKm(a: LatLng, b: LatLng): number;
function nextWeekdayAt(hourIST: number, now?: Date): Date; // next Mon–Fri at hourIST:00 IST strictly after now
function travelMinutes(from: LatLng, to: LatLng, departAt: Date): Promise<{ minutes: number; source: Source }>;
function refreshCommutes(opts?: { pgId?: number; force?: boolean }): Promise<number>; // rows written
```
- TomTom (when `TOMTOM_KEY`): `GET https://api.tomtom.com/routing/1/calculateRoute/{lat},{lng}:{lat},{lng}/json?key=…&departAt={ISO}&traffic=true&travelMode=car` → `routes[0].summary.travelTimeInSeconds`.
- ORS (when `ORS_KEY`): `POST https://api.openrouteservice.org/v2/directions/driving-car`, header `Authorization: ORS_KEY`, body `{coordinates:[[lng,lat],[lng,lat]]}` → `routes[0].summary.duration` × 1.8.
- Estimate: haversineKm × 1.4 / 18 km/h × 60. Minutes rounded. Each provider call has an 8 s `AbortSignal.timeout`; any error or non-2xx falls through to the next.
- `refreshCommutes`: for each live park × PG within 10 km straight-line, slot `am` = PG→park at `nextWeekdayAt(9)`, `pm` = park→PG at `nextWeekdayAt(18)`; skips rows younger than 30 days unless `force`; upserts on (pgId, techParkId, slot). Sequential calls (free-tier rate limits).

- [ ] **Step 1: Write the failing tests:** haversine Infosys EC → Wipro EC between 1.7 and 2.1 km; `nextWeekdayAt(9, Sat 2026-12-19T10:00Z)` = `2026-12-21T03:30:00.000Z`; `nextWeekdayAt(9, Mon 2026-12-21T03:00Z)` = same day 03:30Z; with no keys, `travelMinutes` returns source "estimate" and the formula's value; with `TOMTOM_KEY` and mocked `fetch` returning 1500 s → `{minutes:25, source:"tomtom"}`; TomTom mock rejects and `ORS_KEY` set with 1000 s → `{minutes:30, source:"ors"}`; `refreshCommutes()` on seeded DB writes 2 rows per in-range pair and a second call writes 0.
- [ ] **Step 2:** `npm test -- commute` → FAIL.
- [ ] **Step 3:** Implement; `scripts/commute.ts` calls `refreshCommutes({ force: process.argv.includes("--force") })` and logs the count. Workflow: weekly cron `0 20 * * 0`, plus `workflow_dispatch`, Node 22, `npm ci && npm run commute`, env from secrets `DATABASE_URL`, `TOMTOM_KEY`, `ORS_KEY`.
- [ ] **Step 4:** `npm test -- commute` → PASS; `npm run commute` locally prints a count > 0.
- [ ] **Step 5:** Commit `feat: commute times with provider fallback`.

### Task 4: Search queries and read API

**Files:** Create `src/lib/queries.ts`, `src/app/api/tech-parks/route.ts`, `src/app/api/pgs/route.ts`, `src/app/api/pgs/[id]/route.ts`; Test `src/lib/queries.test.ts`

**Interfaces:**
- Consumes: `getDb`, `rankPgs`, `haversineKm`.
- Produces:
```ts
const filtersSchema: z.ZodType<Filters>; // coerces; invalid/empty values become undefined
type Filters = { maxRent?: number; gender?: "male" | "female"; sharing?: 1 | 2 | 3 | 4 };
function listParks(): Promise<Park[]>; // live first, then coming_soon, by name
function searchPgs(parkId: number, f: Filters): Promise<SearchResult[]>;
// SearchResult = Ranked<Candidate> & { name; address; gender; verifiedAt: Date|null; reviewCount; onlineCount|null; commuteSource: Source|null; matchingSharing: number }
function getPg(id: number): Promise<PgDetail | null>; // pg (ownerPhone removed), rooms, photoIds, commutes per live park, approved reviews (author first name only), averages
```
- Gender filter: `male` matches male+any, `female` matches female+any. Rent = cheapest room matching sharing (if set) and gender; PGs with no matching room or rent > maxRent are excluded. Candidates: PGs within 10 km of the park. `GET /api/pgs?park=&max_rent=&gender=&sharing=` → 400 only when `park` is missing; 404 for unknown/coming-soon park.

- [ ] **Step 1: Write the failing tests** against seeded DB: `searchPgs(infosys, {})` returns all in-range PGs sorted by score; `{gender:"female"}` excludes male-only PGs; `{maxRent: 1}` → `[]`; `filtersSchema.parse({max_rent:"abc", gender:"x", sharing:"9"})` → `{}`; `getPg(id)` has no `ownerPhone` key; `getPg(99999)` → null.
- [ ] **Step 2:** `npm test -- queries` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test -- queries` → PASS.
- [ ] **Step 5:** Commit `feat: search queries and read API`.

### Task 5: Public pages, leads, map, online reputation, Google reviews

Invoke `frontend-design:frontend-design` first; choose one direction and apply it to every page.

**Files:**
- Create: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` (choose park), `src/app/park/[id]/page.tsx` (filters as a GET form + ranked cards), `src/app/pg/[id]/page.tsx`, `src/components/PgMap.tsx` (client, maplibre, style `https://tiles.openfreemap.org/styles/liberty`), `src/components/ContactButtons.tsx` (client), `src/components/GoogleReviews.tsx` (client), `src/app/api/pgs/[id]/leads/route.ts`, `src/app/api/pgs/[id]/google-reviews/route.ts`, `src/app/api/photos/[id]/route.ts`, `src/lib/phone.ts`, `src/lib/google.ts`, `src/lib/ratelimit.ts`, `src/proxy.ts`
- Test: `src/lib/phone.test.ts`, `src/lib/ratelimit.test.ts`

**Interfaces:**
- Consumes: `listParks`, `searchPgs`, `getPg`, `filtersSchema`.
- Produces: `normalizeIndianPhone(raw: string): string | null` (→ `91` + 10 digits starting 6–9); `ipHash(req: Request): string` (sha256 of `x-forwarded-for` first IP + `IP_SALT`); `tooMany(table: "lead" | "waitlist", ipHash: string, limit: number, minutes: number): Promise<boolean>`; `placeDetails(placeId: string): Promise<GoogleReviews | null>` and `findPlace(query: string, near: LatLng): Promise<{ id; name; address } | null>` in `src/lib/google.ts` (both null without `GOOGLE_PLACES_KEY`).
- Leads: `POST /api/pgs/:id/leads {channel:"call"|"whatsapp"}` → 429 after 20 per ip per 10 min; inserts lead; returns `{ url }`: `tel:+{phone}` or `https://wa.me/{phone}?text=` + encoded "Hi, I found {PG name} on PG Finder. Is a bed available?". Phone = owner's if `phonePublic` else `ADMIN_PHONE`.
- Google reviews: `GET /api/pgs/:id/google-reviews` → 404 without key or place id; else Places API (New) `GET https://places.googleapis.com/v1/places/{id}` with `X-Goog-Api-Key` and `X-Goog-FieldMask: rating,userRatingCount,reviews,googleMapsUri`, `cache: "no-store"`; returns rating, count, mapsUri, and per review: author name, author uri, photo uri, relative time, rating, text. Rendered only after tapping "Show Google reviews", headed "Reviews from Google", author names linked, Google Maps attribution shown.
- Maps link: `https://www.google.com/maps/search/?api=1&query={encoded name}&query_place_id={id}`, or `query={lat},{lng}` without a place id.
- `proxy.ts` sets an httpOnly `vid` cookie (random UUID, 1 year) when missing; the park page inserts `(today, vid)` into `visit` with on-conflict-do-nothing.
- Park page card: name, "{am} / {pm} min" ("commute pending" if null; "estimated" tag when source ≠ tomtom), rent and sharing, rating label ("4.3★ · 6 reviews", "Google rating 4.1★", or "No reviews yet"), "Verified N days ago". Coming-soon parks on `/` show "Coming soon" and the waitlist form from Task 8.
- PG page sections in order: photos, name + verified date, contact buttons, rooms table, deposit/notice/rules/food, commute per live park, map, verified reviews + "Write a review" link, "Online reputation (unverified)" box (only when online fields exist), Google reviews button (only when key and place id).

- [ ] **Step 1: Write the failing tests:** `normalizeIndianPhone` for "+91 98450 12345", "098450-12345", "9845012345" → "919845012345"; "12345" and "5845012345" → null. `tooMany("lead", h, 2, 10)` false with 1 row, true with 2.
- [ ] **Step 2:** `npm test -- phone ratelimit` → FAIL.
- [ ] **Step 3:** Implement libs, routes, pages.
- [ ] **Step 4:** `npm test` → PASS. `npm run dev`; at 375 px width check `/` → Infosys EC → ranked list → PG page; tap WhatsApp opens a wa.me link; map renders; `curl -X POST localhost:3000/api/pgs/1/leads -d '{"channel":"call"}'` returns a `tel:` url. Screenshot each page.
- [ ] **Step 5:** Commit `feat: public pages, leads, map, online reputation`.

### Task 6: Sign-in, reviews, my data, privacy

**Files:**
- Create: `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/signin/page.tsx`, `src/lib/reviews.ts`, `src/app/pg/[id]/review/page.tsx`, `src/app/api/pgs/[id]/reviews/route.ts`, `src/app/me/page.tsx`, `src/app/privacy/page.tsx`
- Test: `src/lib/reviews.test.ts`

**Interfaces:**
- Produces in `src/auth.ts`: `auth, signIn, signOut, handlers` (Auth.js v5, JWT sessions); Google provider when `AUTH_GOOGLE_ID` set; Credentials provider "dev" (email only) when `NODE_ENV !== "production"` and no Google id. `signIn` callback upserts `user` (id = lowercased email). `requireUser(): Promise<{ id; email; name }>` (redirects to `/signin`), `isAdmin(email: string): boolean` (comma list `ADMIN_EMAILS`, case-insensitive), `requireAdmin()`.
- Produces in `src/lib/reviews.ts`:
```ts
const reviewInput: z.ZodType<ReviewInput>; // food, cleanliness, safety int 1–5; depositReturned boolean | null; text 20–2000 chars; consent literal true
function validateProof(file: File | null): { mime: string; bytes: Uint8Array } | { error: string };
function submitReview(userId: string, pgId: number, input: ReviewInput, proof: { mime; bytes }): Promise<{ ok: true } | { error: string }>;
function moderateReview(id: number, decision: "approved" | "rejected"): Promise<void>; // sets status, proof = null, proofMime = null
function deleteUserData(userId: string): Promise<void>; // deletes reviews then user
```
- Limits: 3 reviews per user per day → `{error:"Too many reviews today. Try again tomorrow."}`; duplicate (pgId, userId) → `{error:"You've already reviewed this PG."}`; validateProof errors: "Upload a photo or PDF (JPG, PNG, WebP or PDF)." and "Proof must be 2 MB or smaller.". Route returns 400 with `{error}`.
- Review page form text: what proof means (rent receipt, agreement, ID card from the PG), that it's seen only by the admin and deleted after checking, consent checkbox. `/me` lists own reviews with status and a "Delete my data" button (server action → `deleteUserData` → signOut). `/privacy`: what is collected (Google name/email, reviews, proof files deleted after checking, waitlist contact, anonymous visit cookie, hashed IP for rate limits), why, retention, how to delete, contact email from `CONTACT_EMAIL`; referencing the DPDP Act 2023.

- [ ] **Step 1: Write the failing tests:** valid submit → pending row with proof; second submit same PG → duplicate error, still 1 row; 4th review in a day → limit error; `validateProof` with `text/plain` → type error, 3 MB jpeg → size error, null → type error; `moderateReview(id,"approved")` → status approved, proof null; `deleteUserData` removes user and reviews; `isAdmin("A@x.com")` true with `ADMIN_EMAILS="a@x.com, b@y.com"`.
- [ ] **Step 2:** `npm test -- reviews` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS; in dev, sign in with the dev provider, submit a review with an image, see it under `/me` as pending, confirm it is not on the PG page.
- [ ] **Step 5:** Commit `feat: sign-in, verified reviews, data deletion, privacy`.

### Task 7: Admin

**Files:**
- Create: `src/app/admin/layout.tsx` (calls `requireAdmin`), `src/app/admin/page.tsx` (metrics + PG list), `src/app/admin/pg/[id]/page.tsx` (`id = "new"` creates), `src/app/admin/pg/actions.ts`, `src/app/admin/pg/[id]/poster/page.tsx`, `src/app/admin/reviews/page.tsx`, `src/app/api/admin/proof/[id]/route.ts`, `src/lib/admin.ts`
- Test: `src/lib/admin.test.ts`

**Interfaces:**
- Consumes: `requireAdmin`, `refreshCommutes`, `moderateReview`, `findPlace`, `normalizeIndianPhone`.
- Produces in `src/lib/admin.ts`: `pgInput` zod schema (all pg fields except ids/timestamps; lat 12.7–13.3, lng 77.3–77.9; ownerPhone through `normalizeIndianPhone`; onlineRating 1–5 optional; rooms array of `{sharing 1–4, rent 1000–100000, vacancies 0–50}`); `savePg(id: number | null, input): Promise<number>` (replaces rooms; sets `onlineCheckedAt` = now when online fields change); `markVerified(id)`; `metrics(): Promise<{ visitors30d; leads30d; contactsPerVisitor; waitlistByPark: {park; count}[]; verifiedPgs; reviews: {pending; approved} }>`.
- Actions: save → `savePg` then `refreshCommutes({ pgId, force: true })`; add/delete photo (validated, ≤ 1 MB); "Mark verified today"; "Find on Google" → `findPlace(name + ", " + address, {lat,lng})`, stores id and shows the matched name and address so the admin can confirm or clear it (button hidden without key).
- Review queue: pending reviews oldest first, ratings, text, proof inline from `/api/admin/proof/:id` (admin-only, 404 once null), Approve / Reject.
- Poster: A4 print page with PG name, "Lived here? Leave a verified review", QR code (`qrcode` `toDataURL`) of `${NEXT_PUBLIC_SITE_URL}/pg/{id}/review`, and a print button.

- [ ] **Step 1: Write the failing tests:** `savePg(null, valid)` creates pg + rooms; `savePg(id, …)` with 1 room replaces 3; invalid lat 20 rejected by `pgInput`; `metrics()` after inserting 2 visits and 1 lead → contactsPerVisitor 0.5; non-admin request to `/api/admin/proof/1` → 404 (route test calling the handler with a mocked `auth`).
- [ ] **Step 2:** `npm test -- admin` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS; in dev as admin (`ADMIN_EMAILS` includes the dev email) add a PG, see commute rows appear, approve the Task 6 review and confirm it shows on the PG page and its proof URL now 404s; print-preview a poster.
- [ ] **Step 5:** Commit `feat: admin, moderation, QR posters, metrics`.

### Task 8: Waitlist

**Files:** Create `src/app/api/waitlist/route.ts`, `src/components/WaitlistForm.tsx`, `src/lib/waitlist.ts`; Modify `src/app/page.tsx`; Test `src/lib/waitlist.test.ts`

**Interfaces:**
- Produces: `joinWaitlist(input: { contact: string; techParkId: number; consent: true }, ipHash: string): Promise<{ ok: true } | { error: string }>`. Contact = email or Indian phone (normalized). Duplicate (contact, park) returns ok (no leak). 5 per ip per 10 min → 429 "Too many sign-ups. Try again in a few minutes." Only `coming_soon` parks accepted.

- [ ] **Step 1: Write the failing tests:** email and "+91 98450 12345" accepted; "hello" rejected; same contact twice → ok, 1 row; live park rejected; 6th call from same ip → error.
- [ ] **Step 2:** `npm test -- waitlist` → FAIL.
- [ ] **Step 3:** Implement; form shows the consent line "I agree to be contacted when PG Finder launches here. See the privacy notice."
- [ ] **Step 4:** `npm test` → PASS; join Whitefield's waitlist from `/` in dev and see it in admin metrics.
- [ ] **Step 5:** Commit `feat: coming-soon waitlist`.

### Task 9: Deploy docs and final check

**Files:** Create `README.md`; Modify `.env.example`

- [ ] **Step 1:** `.env.example` lists, each with a one-line comment and where to get it free: `DATABASE_URL` (Supabase → Project Settings → Database, pooled URI), `AUTH_SECRET` (`npx auth secret`), `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAILS`, `ADMIN_PHONE`, `CONTACT_EMAIL`, `IP_SALT`, `NEXT_PUBLIC_SITE_URL`, `TOMTOM_KEY`, `ORS_KEY`, `GOOGLE_PLACES_KEY` (needs billing account; ~1,000 free/month).
- [ ] **Step 2:** README: run locally (3 commands), the free accounts table, deploy to Vercel (env vars, `npm run db:migrate` against Supabase, GitHub secrets for the commute workflow), Vercel Hobby is non-commercial, TomTom storage terms to check, what's not built yet (LLM summaries, ML ranking, owner dashboard).
- [ ] **Step 3:** `npm test` → all PASS; `npm run build` → succeeds with no type errors; `npm run lint` → clean.
- [ ] **Step 4:** Commit `docs: setup and deploy guide`.
