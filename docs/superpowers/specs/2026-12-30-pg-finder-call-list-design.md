# PG Finder: PGs to call (real names from OpenStreetMap)

Short design, approved in conversation on 2026-12-30 ("yes").

## Why

The site's only PGs are 8 invented samples. The user wants real PGs under their real names. OpenStreetMap has about 414 named PGs and hostels across Bengaluru, but no rents, rooms or free beds. Inventing those would mislead people. So OpenStreetMap supplies a private list of PGs for the admin to call, and every public listing still gets its details from the owner, with the admin verifying it.

## Goals

- An admin "PGs to call" list of real places from OpenStreetMap, nearest park first. Each entry has its name, address, distance to the park and phone number when OpenStreetMap has one.
- "Add as PG" opens the admin form pre-filled with the name, address and location. Saving it marks the entry done.
- "Not a PG" hides an entry, for closed places and college hostels.
- "Refresh from OpenStreetMap" re-reads the data. Entries already handled stay handled.
- A script removes the 8 sample PGs from a database, for use once real ones are verified.
- A footer credit: "Some listings found via OpenStreetMap".

## Non-goals

- Publishing anything straight from OpenStreetMap.
- Scraping any site other than OpenStreetMap's public Overpass API, which is used once per refresh.

## Design

**Data.** A new table `call_lead`:
- `osmId` text primary key, such as "node/123";
- `name`, `address` (built from `addr:*` tags, possibly empty), `lat`, `lng`;
- `phone` (from `phone` or `contact:phone`, possibly null);
- `status`: "new", "added" or "skipped", default "new";
- `pgId` (nullable, references pg, on delete set null);
- `updatedAt`.

**Refresh.** `refreshCallLeads(f = fetch)` sends one Overpass query over the Bengaluru box. It matches names containing PG, Paying Guest, Co-living or Hostel, plus `tourism=hostel` and named dormitories.
- It drops names matching college, university, institute, school, medical, nursing, engineering, youth hostel, backpacker or Zostel, and government hostels.
- It upserts by `osmId`: new entries are inserted; existing ones have their name, address, location and phone updated while keeping their status.
- It returns `{ added, updated }`.
- An Overpass failure returns `{ error: "OpenStreetMap didn't answer. Try again in a minute." }`.
- The request carries the User-Agent "PG-Finder/1.0".

**Admin page `/admin/calls`.**
- **Controls:** a park select (default Infosys Electronic City) and a "Show skipped" toggle.
- **Rows:** "new" entries within 10 km of the chosen park, sorted by distance. Each row shows the name, address or "No address in OpenStreetMap", "{d} km", the phone as a tel link or "No phone listed", and two buttons: "Add as PG" and "Not a PG".
- **Count:** "{n} to call near {park}".
- **Refresh:** the "Refresh from OpenStreetMap" button reports "Found {added} new, updated {updated}."
- **Nav:** the admin nav gains "PGs to call".

**Add as PG.**
- `/admin/pg/new?lead={osmId}` pre-fills the name, address, latitude and longitude, and shows the phone as the owner's mobile if it is a valid Indian mobile number.
- It carries a hidden `lead` field. When `savePgAction` saves a new PG with `lead`, the lead becomes `status: "added"` with its `pgId`.

**Sample removal.** `npm run samples:remove` deletes PGs named "Sample PG n" and their rooms, photos, commutes and reviews (through the cascades), and prints how many went. Tests keep their own seeded samples.

**Credit.** Next to Privacy, the footer gains "Some listings found via OpenStreetMap", linking to https://www.openstreetmap.org/copyright.

## Constraints

- Admin only. Phones from OpenStreetMap never appear publicly unless the owner agrees, through the normal form's "show publicly" box.
- No new dependencies.
