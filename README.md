# PG Finder

Find a PG (paying guest accommodation) in Bengaluru by how long the commute to work takes. Pick your tech park, or type where you'll be working, and see the PGs around it ranked by rush-hour commute, rent and what verified residents say. Then call or WhatsApp the owner.

**Live:** https://pg-finder-psi-livid.vercel.app

## What it does

- **16 tech parks** across Whitefield, Outer Ring Road, Electronic City, Manyata, Mysore Road and more. Each one shows the PGs within 10 km.
- **Any place:** `/near` takes an address or area name and finds PGs around it.
- **Verified PGs** come with rent, room types, food, rules, photos, the rush-hour commute and reviews from residents who uploaded proof of stay. They're ranked by commute, price, food or safety, whichever you care about most.
- **Real PGs by area:** PGs from OpenStreetMap that nobody has checked yet are listed by neighbourhood (name, address, distance and a commute estimate), marked "Rent not listed yet".
- **Owners** can list their PG at `/list`. An admin checks every listing before it shows up.
- **Admin** (`/admin`): add and verify PGs, moderate reviews, print QR posters residents scan to leave a review, and work through the OpenStreetMap call list.

Ranking is a plain weighted formula in `src/lib/rank.ts`, not machine learning. Listings are never scraped from other sites, and the app never invents rents, ratings or reviews for real PGs.

## Privacy rules the code keeps

- An owner's phone number is shown only when the owner agreed. Otherwise Call and WhatsApp go to the admin's number (`ADMIN_PHONE`).
- Phone numbers that come from OpenStreetMap are only on the admin call list, never on public pages.
- Proof-of-stay files are deleted once a review is approved or rejected.
- IP addresses are salted and hashed before being stored for rate limiting.

## Run it locally (no accounts needed)

Needs Node 22.

```bash
npm install
cp .env.example .env.local      # then set AUTH_SECRET (npx auth secret) and ADMIN_EMAILS=you@example.com
npm run seed                    # tech parks plus a few sample PGs, into ./.pglite
npm run leads:refresh           # optional: real PGs from OpenStreetMap
npm run commute                 # commute times (a straight-line estimate without API keys)
npm run dev                     # http://localhost:3000
```

Locally the database is PGlite, an embedded Postgres stored in `./.pglite`, so no database server is needed. It allows one process at a time, so stop `npm run dev` before running a script against it.

Without Google credentials, `/signin` offers an email sign-in that only works in development. Sign in with an address listed in `ADMIN_EMAILS` to open `/admin`.

`npm test` runs the tests (about a minute). Each test file gets its own in-memory Postgres.

## Built with

Everything is on a free tier.

| Part | Tool |
|---|---|
| App, pages and API | Next.js 16 (App Router), React 19, TypeScript |
| Database | Postgres: Neon in production, PGlite locally, through Drizzle ORM |
| Sign-in | Auth.js with Google |
| Maps | MapLibre with OpenFreeMap tiles (no key) |
| Places and PGs | OpenStreetMap (Nominatim for search, Overpass for PGs and neighbourhoods) |
| Commute times | TomTom, then OpenRouteService, then a straight-line estimate |
| Weekly commute refresh | GitHub Actions (`.github/workflows/commute.yml`) |
| Hosting | Vercel Hobby |
| Live Google reviews (optional) | Google Places API (New), needs a card on file |

Photos and proof-of-stay files live in Postgres, so there's no separate file storage (fine up to roughly 200 MB of photos).

## Project layout

```
src/app/          pages and API routes
src/components/   UI (src/components/reactbits/ holds trimmed React Bits animations)
src/lib/          search, ranking, commute, OpenStreetMap call list, admin logic (tests sit next to each file)
src/db/           Drizzle schema, connection and seed data
drizzle/          SQL migrations
scripts/          seed, commute, call-list refresh
docs/superpowers/ design notes and plans for each feature
```

## Deploying

1. **Vercel:** import this repository, or run `vercel deploy --prod`.
2. **Database:** in the Vercel project, Storage → Create Database → Neon (Free), connected to the project. That sets `DATABASE_URL`.
3. **Every deploy** runs `npm run vercel-build`: it applies migrations, adds any missing tech parks, fills the OpenStreetMap call list when it needs it, then builds.
4. **Variables:** `AUTH_SECRET` (`npx auth secret`), then as needed `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAILS`, `ADMIN_PHONE`, `CONTACT_EMAIL`, `IP_SALT`, `NEXT_PUBLIC_SITE_URL`. All of them are listed in `.env.example`. Without Google sign-in, people can browse the live site but nobody can sign in, admins included.
5. **Google sign-in:** create an OAuth client (Web application) in Google Cloud Console with `https://YOUR-DOMAIN/api/auth/callback/google` as a redirect URI.
6. **Commute job:** in GitHub → Settings → Secrets → Actions, add `DATABASE_URL`, plus `TOMTOM_KEY` and `ORS_KEY` if you have them. It runs every Monday at 01:30 IST, or on demand from the Actions tab.

Preview deployments use the same database as production unless you give them their own Neon branch.

## Before scaling

- **Vercel Hobby is for non-commercial use.** Move to Vercel Pro or another host before charging for anything.
- **TomTom's terms** may limit how long routing results can be stored. The app keeps them for up to 30 days.
- **Google reviews** are fetched live when a visitor asks for them and never stored. Only the place ID is saved.
- **DPDP Act:** the privacy page covers collection, retention and deletion. Have it reviewed before launch.

## Not built yet

Review summaries, learned ranking weights, metro and bus distance, nearby food and gyms, an owner dashboard, featured listings.

## Data credits

PG locations and neighbourhood names © OpenStreetMap contributors, available under the Open Database License (ODbL).
