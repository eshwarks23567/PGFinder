# PG Finder

Pick your Bengaluru tech park and budget, and see PGs ranked by rush-hour commute, rent and verified resident reviews. Then call or WhatsApp the owner. Pilot: Electronic City.

Design: [docs/superpowers/specs/2026-12-21-pg-finder-design.md](docs/superpowers/specs/2026-12-21-pg-finder-design.md)

## Run it locally (no accounts needed)

Needs Node 22.

```bash
npm install
cp .env.example .env.local      # then set AUTH_SECRET (npx auth secret) and ADMIN_EMAILS=you@example.com
npm run seed                    # loads sample Electronic City data into ./.pglite
npm run commute                 # works out commute times (straight-line estimate without keys)
npm run dev                     # http://localhost:3000
```

Without Google credentials, `/signin` shows a development-only email sign-in. Sign in with an address listed in `ADMIN_EMAILS` to open `/admin`.

`npm test` runs the test suite (about a minute; each file gets its own in-memory Postgres).

## What it's built with

All free. Only the hosting accounts are needed to go live.

| Part | Tool | Cost |
|---|---|---|
| App, pages and API | Next.js 16, React 19, TypeScript | Free |
| Database | Postgres: Neon (through Vercel) in production, PGlite (embedded) locally | Neon free tier: 0.5 GB |
| Database access | Drizzle ORM | Free |
| Sign-in | Auth.js with Google | Free |
| Maps | MapLibre + OpenFreeMap tiles | Free, no key |
| Commute times | TomTom → OpenRouteService → straight-line estimate | Free tiers, no card |
| Weekly commute refresh | GitHub Actions (`.github/workflows/commute.yml`) | Free |
| QR posters | `qrcode` | Free |
| Hosting | Vercel Hobby | Free (non-commercial, see below) |
| Live Google reviews (optional) | Google Places API (New) | ~1,000 free/month, needs a card on file |

Photos and proof-of-stay files are stored in Postgres, so no separate file storage service is needed (fine up to roughly 200 MB of photos).

## Going live

1. **Vercel**: create the project and deploy with `vercel deploy --prod` (or import the repo).
2. **Database**: in the Vercel project, *Storage* → *Create Database* → *Neon* (Free) → connect it to the project. That sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. **Every deploy** runs `npm run vercel-build`: it migrates the database, adds any missing tech parks, fills the call list from OpenStreetMap the first time, then builds. No manual `db:migrate`.
4. **Variables**: add `AUTH_SECRET` (`npx auth secret`), then as needed `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAILS`, `ADMIN_PHONE`, `CONTACT_EMAIL`, `IP_SALT`, `NEXT_PUBLIC_SITE_URL`. Without Google sign-in the live site can be browsed but nobody can sign in, admins included.
5. **Google sign-in**: in Google Cloud Console create an OAuth client (Web application) with `https://YOUR-DOMAIN/api/auth/callback/google` as a redirect URI.
6. **Commute job**: in GitHub → Settings → Secrets → Actions, add `DATABASE_URL`, and `TOMTOM_KEY` / `ORS_KEY` if you have them. It runs every Monday at 01:30 IST, or on demand from the Actions tab. Saving a PG in admin also recomputes its commute immediately.
7. **Call list**: refresh it from `/admin/calls`, or with `npm run leads:refresh` and `DATABASE_URL` set.

## Running the pilot

- **Add a PG**: `/admin` → *Add a PG*. Only tick "show number publicly" if the owner agreed. Otherwise Call/WhatsApp go to `ADMIN_PHONE`.
- **Verify monthly**: press *Mark verified today* after each owner check. Every listing shows its last-verified date, and a new PG stays out of search results until you verify it the first time.
- **Online reputation**: enter the Google rating, review count and a short summary in your own words. Until a PG has verified reviews, its ranking uses this Google rating.
- **Collect reviews**: print the QR poster for each PG (`/admin/pg/<id>/poster`). Residents scan it, sign in, and upload proof of stay.
- **Moderate**: `/admin/reviews`. Approving or rejecting deletes the proof file.
- **Watch the main metric**: owner contacts per visitor, on `/admin`.

## Things to check before scaling

- **Vercel Hobby is for non-commercial use.** Before selling featured listings, move to Vercel Pro or another host.
- **TomTom's terms** may limit how long routing results can be stored. The app keeps them for up to 30 days. Read the terms for your plan before relying on it.
- **Google reviews** are fetched live when a visitor taps the button and are never stored, as Google's terms require. Only the place ID is saved.
- **DPDP Act**: the privacy page covers collection, retention and deletion. Have it reviewed before launch.

## Not built yet

LLM review summaries (once a PG has 5+ approved reviews), learned ranking weights (once there are a few hundred contacts and stays), metro/bus distance, nearby food and gyms, owner dashboard, featured listings.
