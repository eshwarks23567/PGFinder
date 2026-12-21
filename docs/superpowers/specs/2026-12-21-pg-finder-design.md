# PG Finder MVP: Design

Source docs: `product.md`, `technical.md` (user-supplied). This doc records what was decided on top of them.

## Intent
People moving near Bengaluru tech parks can't judge PGs on what matters: real commute, food, cleanliness, rules, deposit terms. PG Finder answers "pick your tech park and budget, get PGs ranked by commute and real resident experience". Goal of this build: a working Electronic City pilot the owner can load verified PGs into and put in front of real residents, at zero running cost.

## Goals
- Mobile-first web app: choose park → set budget/gender/sharing → ranked list → PG detail → Call / WhatsApp owner.
- Commute times at morning and evening peak, traffic-aware when a key is available.
- Verified reviews only (proof of stay, admin moderation).
- One-person admin: add PGs and rooms, mark verified, moderate reviews, see leads.
- Zero cost: every service on a free tier, no card required.
- Runs locally with no accounts or keys at all.

## Non-goals (from product.md)
Online booking, payments, chat, native apps, owner dashboard, match score, metro/bus distance, LLM review summaries (later, once a PG has 5+ approved reviews).

## Anti-goals
- A listing without a last-verified date, or a review without proof of stay.
- Paid placement that affects scores (no paid placement exists in MVP).
- Publishing an owner's number without permission.
- Showing an estimated commute as if it were traffic-based.

## Constraints
- Free tiers only: Supabase (Postgres 500 MB), Vercel Hobby (non-commercial: move to a paid plan or Cloudflare before selling featured listings), GitHub Actions, TomTom (~2,500 requests/day), OpenRouteService (~2,000/day), OpenFreeMap tiles.
- India DPDP Act: privacy notice, consent, data deletion.
- TomTom's terms may restrict storing results; check before relying on it in production.

## Approaches considered
**Commute source** (user picked C):
- A. TomTom only: traffic-aware via historical traffic at a set departure time; needs a key; storage terms risk.
- B. OpenRouteService × peak multiplier (1.8): free-flow time, no traffic; a guess.
- C. **Chosen:** TomTom when `TOMTOM_KEY` is set, else ORS × 1.8 when `ORS_KEY` is set, else straight-line estimate (distance × 1.4 at 18 km/h) so it runs with no keys. Each commute row records its `source`; the UI labels non-TomTom times "estimated".

**Online reviews to start with** (user picked C; scraping Google/NoBroker/Justdial etc. ruled out: their terms forbid it, Google blocks it, and it copies reviewers' personal data):
- A. Live Google reviews via the official Places API: real text, up to 5 per place, must be fetched live and attributed, never stored; ~1,000 free lookups/month but needs a Google Cloud billing account (card).
- B. Admin enters Google rating, review count, date checked and a 2–3 line summary in their own words while verifying. Free, no card.
- C. **Chosen:** both. B feeds ranking from day one; A shows on tap only when `GOOGLE_PLACES_KEY` is set, otherwise the section is hidden.

**Suggestions / ranking** (asked: ML, LLM or agent?): none for MVP. Weighted formula from technical.md, which is explainable and needs no data. ML ranking once there are a few hundred leads/stays; LLM for review summaries later; agent not a fit for a single query.

## Decisions (builder's calls, stated to the user)
- **Stack:** Next.js (App Router, TypeScript), Drizzle ORM. Postgres in prod (Supabase), **PGlite** (in-process Postgres) locally when `DATABASE_URL` is unset, same schema and queries.
- **No PostGIS:** PGs and parks store `lat`/`lng`; nothing in the MVP needs spatial queries (ranking uses the commute table). Deviation from technical.md, add PostGIS for "nearby food/gyms".
- **No object storage:** photos and proof-of-stay files stored as `bytea` in Postgres, served through API routes. Proof files are never public and are deleted on approve/reject. Deviation from technical.md; ceiling ~200 MB of photos, then move to Supabase Storage.
- **Auth:** Auth.js with Google provider. Admins = emails in `ADMIN_EMAILS`. Without Google credentials and in development only, a "dev sign-in" with a typed email is enabled.
- **Maps:** MapLibre GL + OpenFreeMap tiles (no key), on the PG detail page.
- **Commute job:** `npm run commute` computes missing or >30-day-old rows for every live park × PG × slot. Run weekly by GitHub Actions cron and inline when the admin saves a PG. Slots: `am` = PG→park departing next weekday 09:00 IST; `pm` = park→PG departing 18:00 IST.

## Data model
| Table | Fields |
|---|---|
| tech_park | id, name, cluster, lat, lng, status (`live` / `coming_soon`) |
| pg | id, name, address, lat, lng, gender (`male`/`female`/`any`), deposit, notice_days, rules, food (text), owner_phone, phone_public (bool), verified_at, created_at, google_place_id, online_rating (1–5), online_count, online_checked_at, online_summary |
| room | id, pg_id, sharing (1–4), rent, vacancies |
| photo | id, pg_id, mime, data (bytea) |
| commute | pg_id, tech_park_id, slot (`am`/`pm`), minutes, source (`tomtom`/`ors`/`estimate`), computed_at; PK (pg_id, tech_park_id, slot) |
| user | id, email, name, created_at |
| review | id, pg_id, user_id, food, cleanliness, safety (1–5), deposit_returned (bool, nullable), text, status (`pending`/`approved`/`rejected`), proof_mime, proof (bytea, nulled after moderation), created_at; unique (pg_id, user_id) |
| waitlist | id, contact, tech_park_id, consented_at, ip_hash; unique (contact, tech_park_id) |
| lead | id, pg_id, channel (`call`/`whatsapp`), ip_hash, created_at |
| visit | day, visitor_id; PK both (anonymous cookie, for contacts-per-visitor) |

## Ranking
A park's candidate PGs are those within 10 km straight-line of it (builder's call). Over PGs with a room matching gender/sharing and rent ≤ max_rent (cheapest matching room counts):
- commute = 1 − min(avg(am, pm), 90) / 90
- budget_fit = (max_rent − rent) / max_rent; when no max_rent, min-max scaled across results, cheaper = 1
- rating = (mean of food, cleanliness, safety over approved reviews − 1) / 4, labelled with the verified rating; with no approved reviews but an admin-entered `online_rating`, (online_rating − 1) / 4 labelled "Google rating"; neither = 0.5 with "No reviews yet"
- score = 0.4·commute + 0.3·budget_fit + 0.3·rating; PGs with no commute row get commute 0.5 and "commute pending".
Each card shows why: commute, rent vs budget, rating. Pure function with a self-check test.

## Pages and routes
- `/` choose park; live parks first, coming-soon parks open a waitlist form (contact + consent checkbox).
- `/park/[id]?max_rent=&gender=&sharing=` filters + ranked list (card: name, am/pm minutes, cheapest matching rent, rating or "No reviews yet", "Verified N days ago").
- `/pg/[id]` photos, map, rooms table, deposit, notice, rules, food, commute to each live park, approved (verified) reviews, an "Online reputation (unverified)" box (admin's Google rating, count, checked date, summary, "See on Google Maps" link), a "Show Google reviews" button when `GOOGLE_PLACES_KEY` is set (fetches `GET /api/pgs/:id/google-reviews` live: rating, count and up to 5 reviews with author name, profile link, relative time and Google attribution; nothing stored), Call / WhatsApp (owner's number only if phone_public; otherwise the same buttons go to the admin's number from `ADMIN_PHONE`, who relays; builder's call), "Write a review".
- `/pg/[id]/review` signed in; ratings, text, proof-of-stay upload (image/PDF ≤ 2 MB), consent checkbox.
- `/me` my reviews, delete my data (reviews + user row).
- `/privacy` notice.
- `/admin` metrics (visitors, leads, contacts per visitor, waitlist by park, verified PGs, reviews), PG list, add/edit PG + rooms + photos, "Mark verified today", review queue with proof viewer → approve/reject (deletes proof), online reputation fields on the PG form, "Find on Google" that stores `google_place_id` via Places Text Search (IDs only) when the key is set, printable QR poster per PG at `/admin/pg/[id]/poster` linking to `/pg/[id]/review`.
- API per technical.md: `GET /api/tech-parks`, `GET /api/pgs`, `GET /api/pgs/:id`, `POST /api/pgs/:id/reviews`, `POST /api/pgs/:id/leads` (logs then returns tel:/wa.me link), `POST /api/waitlist`. Admin mutations as server actions guarded by admin check.

## Security and privacy
- Writes rate-limited by counting the caller's recent rows by `ip_hash` (salted SHA-256) in the DB: leads 20/10 min, waitlist 5/10 min, reviews 3/day per user.
- Input validation with zod at every write. Upload type/size checked server-side.
- Proof files only viewable by admins; deleted on moderation.
- Google review content is never written to the DB or cached; only `google_place_id` is stored (allowed by Google's terms).
- Owner phone never sent to the client unless `phone_public`.

## Seed (local only)
Real tech parks with approximate coordinates: Electronic City cluster live (Infosys, Wipro, Electronic City Phase 1, Phase 2), ORR, Whitefield, Manyata as coming soon. About 8 PGs named "Sample PG 1…" with sample rooms and reviews, clearly fake, never seeded in prod.

## Left to the builder
Visual design (mobile-first, distinctive, not templated), component structure, exact copy, the GitHub Actions workflow file, deployment README listing every free account and env var.
