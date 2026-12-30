# PG Finder: search near any place

Short design, approved in conversation on 2026-12-30 ("both", then "yup").

## Why

Not everyone works in one of the 16 tech parks. People also want to search near an office, a college, or an area they'd like to live in. Tech parks stay exactly as they are.

## Goals

- Type any place in Bengaluru and get verified PGs within 10 km of it.
- Two ways to rank, switched by chips:
  - **Commute here** (default): ranked as a park ranks, with commute estimated from distance.
  - **Live near here**: ranked mainly by distance.
- Results look and behave like a park's: same filters, priorities, map and cards. The back button from a PG works, and results can be shared by link.

## Non-goals

- Search-as-you-type suggestions. The free OpenStreetMap search service forbids autocomplete.
- Live-traffic commute times for typed places. Free quotas would run out within a few searches.

## Anti-goals

- Sending anything about the visitor to the place-search service beyond the text they typed.
- A results page that hides that commute times are estimates.

## Approaches considered

- **Finding the place:**
  - OpenStreetMap Nominatim, once per search on the server, limited to Bengaluru and cached in our database. Chosen: it is free and allowed at this volume.
  - Photon autocomplete. Its public server is fair-use only.
  - Asking people to tap a map. Slow on a phone.
- **Commute for a typed place:**
  - Distance-based estimate, the same formula the park pages fall back to (road distance about 1.4× the straight line, at 18 km/h), labelled estimated. Chosen.
  - Live routing per search. It would use up the free quotas.
- **Page structure:** extract the park page's results into one shared view, used by both `/park/[id]` and `/near`. Chosen. A copy of the park page would double every future fix.

## Design

**Search box.** Above the parks list on the home page there's a form: the label "Search any place in Bengaluru", an input `q` and a Search button. It submits `GET /near?q=…` and works without JavaScript.

**Finding places.**
- `findPlaces(q)` calls Nominatim `search` with `format=jsonv2`, `countrycodes=in`, the Bengaluru viewbox (77.3–77.9, 12.7–13.3) with `bounded=1`, `limit=5`, and the User-Agent "PG-Finder/1.0". It returns up to 5 `{ label, lat, lng }`.
- Results are cached in a `place_search` table: the normalised query (lowercase, spaces collapsed) maps to JSON results. Cached results are reused for 30 days, and empty results are cached too.
- If the service fails, the person sees "Place search isn't working right now. Try again, or pick a tech park."
- Queries under 3 characters or over 100 are refused: "Type at least 3 letters."

**`/near` page.**
- **No `lat`/`lng` in the URL:**
  - 0 matches: "We couldn't find {q} in Bengaluru. Try a nearby landmark or area."
  - 1 match: results are shown directly.
  - 2 or more: "Which {q}?" with links to `/near?q=…&lat=…&lng=…&label=…`.
- **With `lat`, `lng` and `label`:** results directly. Coordinates outside Bengaluru, or junk, get the "couldn't find" message.
- **Title:** "PGs near {label}". The map shows the place as the yellow pin.
- **Mode chips:** "Commute here" / "Live near here" (`mode=live`). The default is Commute here, and the choice travels with the filters.
- **Commute here:** each PG gets estimated am and pm minutes and the "estimated" note, ranked by the existing `rankPgs` with priorities.
- **Live near here:** each card shows "{d} km away" to one decimal. Ranking uses `rankPgs` with `near: true`: the commute part becomes the distance scored against the list (closest 1, farthest 0), and the "Shortest commute" tag becomes "Closest". The Commute priority chip is hidden in this mode.
- **Empty:** "No verified PGs near {label} yet" with the "Own a PG near here? List it" link to `/list`. There's no waitlist for typed places.
- **Rank stats:** not recorded for `/near`, so the park figures stay comparable. The PG link carries no `pos`.

**PG page back link.** A PG opened from `/near` gets a `near` parameter holding the list's query string. Its back link reads "Back to PGs near {label}" and goes to `/near?…`, rebuilt from allowed keys only (q, lat, lng, label, mode, max_rent, gender, sharing, priority).

**Privacy.** The privacy page says typed searches are sent to OpenStreetMap's search service to find the place, and that we keep the search text, not who searched.

## Constraints

- Zero cost, no new dependencies, Nominatim usage policy: one request per search, cached, an identifying User-Agent, never per keystroke. No user data goes in requests.
- Tech park pages and their tests are unchanged in behaviour.

## Left to the builder

- Exact styles, and the place of the search box on desktop.
