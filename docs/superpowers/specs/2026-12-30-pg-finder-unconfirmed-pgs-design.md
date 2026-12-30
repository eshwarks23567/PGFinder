# PG Finder: real PGs shown as "not confirmed yet"

Short design, approved in conversation on 2026-12-30 ("yes").

## Why
The user wants real PG names on the site instead of "Sample PG n". OpenStreetMap gives real names and places but no rents, rooms, food or ratings, so the real names go up without any invented detail, clearly marked as unconfirmed, and the samples are removed.

## Goals
- Park results and place-search results show, below the verified PGs (or below the empty state), up to 20 nearest call-list PGs within 10 km that are still to call: name, address when OpenStreetMap has one, "{d} km away", and a "See on OpenStreetMap" link (https://www.openstreetmap.org/{osmId}).
- Heading "Other PGs nearby, not confirmed yet", note "Found on OpenStreetMap. We haven't checked their rent, rooms or food, so call or visit before you decide."
- Skipped leads ("Not a PG") and leads already added as a PG never show.
- Remove the 8 sample PGs from the local database with `npm run samples:remove`.

## Non-goals and constraints
- No phone numbers from OpenStreetMap on public pages. No rent, rating or other detail that the owner hasn't given.
- No map pins for unconfirmed PGs; filters and ranking don't apply to them.
- Production shows them only after the admin presses "Refresh from OpenStreetMap" once.

## Approaches
- Public "unconfirmed" section under results (chosen): honest, no fake data, reuses the call list.
- Rename samples to real names (rejected: invented rents and ratings on real businesses).
- Wait for calls (rejected by the user: they want names up now).
