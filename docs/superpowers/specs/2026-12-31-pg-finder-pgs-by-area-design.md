# Real PGs by area, and no more "no PGs yet" on tech park pages

## Why
Tech park pages open with "No verified PGs near … yet" and a sign-up form, even when 20 real PGs are listed
below, under a heading that says "not confirmed yet". Someone moving near a tech park reads that as "nothing here".
The user wants the real PGs presented by neighbourhood, without the "unconfirmed" wording.

## What people see (tech park and "near a place" pages)
- Section heading **PGs by area**, one line under it: "Found on OpenStreetMap. Rent and rooms not listed yet,
  so call before you visit."
- PGs grouped under their area name (for example "Electronic City Phase 1 · 6 PGs"). Groups nearest first,
  PGs inside a group nearest first. Still at most 20 PGs.
- Each row: name, Ladies / Gents / Ladies and gents (only when the PG's own name says so), distance,
  "about N min" (the same distance estimate checked PGs use), "Rent not listed yet", OpenStreetMap link.
- **When no checked PGs exist**, this section comes first. The "No verified PGs yet" text and the sign-up
  form move below it, reworded to "None of these are verified yet".
- **Filters**: Women / Men filter this section by the gender in the name (unknown gender is hidden while that
  filter is on). Rent and sharing filters still hide it, since we don't know those.

## Rules kept
No phone numbers on public pages. No made-up rents, ratings or reviews. One Overpass request per refresh, no
user data in it. Zero cost.

## Approaches
- **A (picked): separate section, grouped by area.** Honest about missing details, no ranking changes.
- B: mix into the ranked list. Rejected: they have no rent or reviews, so they'd sink to the bottom or need
  invented numbers.
- Area from Nominatim reverse geocoding: rejected, 500+ requests at 1/second. Instead the same Overpass
  request also fetches OpenStreetMap neighbourhood names (place = suburb, neighbourhood, quarter) and each PG
  takes the nearest one.

## Left to the builder
Exact regexes for Ladies/Gents, the empty-state wording beyond the line above, map view stays as it is.
