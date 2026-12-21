# PG Finder UI v2: list + chips

**Why:** make searching feel like the apps people already know (Airbnb, Zillow, Citymapper) without copying any one of them. Commute stays the hero; everything else gets faster to scan and filter.

## Approaches considered
- **List + chips (picked):** familiar filter chips and listing cards, a Map toggle, a sticky price + contact bar. Keeps what works; adds known patterns.
- Map first (Google Maps / Zillow): map with price pins and a bottom sheet. Biggest change and leans on the map, still unconfirmed in a real browser.
- Commute first (Citymapper): PGs grouped by trip length. Least change, but filtering stays clunky.

## Park list (`/park/[id]`)
- **Filter chips** in one horizontally scrolling row, each a plain link that toggles a URL parameter (works without JavaScript): `Under ₹8k`, `Under ₹10k`, `Under ₹12k` (one at a time), `Women`, `Men`, `Single room`, `2 sharing`. The selected chip is filled dark green. `More filters` opens the existing form (custom budget) in a native `<details>`.
- **Sort** as chips after a short label: `Best match` (default), `Shortest commute`, `Lowest rent`. Fixes the "why is the 4-minute PG 6th?" confusion by letting people choose.
- **Cards:** the yellow meter on the left; name with the rating at the top right (`5.0★`); address; `₹8,500 a month · 3 sharing`; evening time; who it's for and last verified.
- **Map toggle:** a floating `Map` button at the bottom of the list (`?view=map`) shows every listed PG as a price pin (`₹8.5k`) around the park; tapping a pin shows name, minutes and rent with a link. A `List` button switches back.

## PG page (`/pg/[id]`)
- **Sticky bottom bar:** `From ₹8,500 a month` on the left, `Call` and `WhatsApp` on the right.
- **Rating line** under the name: `5.0★ · 1 verified review`, linking down to the reviews.
- **Key facts strip** under the header: who it's for, deposit, notice period, food, each as a short label over its value.
- **Review scores as bars:** food, cleanliness and safety averages as short horizontal bars with the number, above the individual reviews.
- Commute, rooms, location and the online-reputation box stay as they are.

## Unchanged
Home page, review form, sign-in, admin, all data and APIs. Colours, Archivo font and the meter stay.

## Calls left to the builder
Chip wording at 390 px width, pin styling, the exact bar widths.
