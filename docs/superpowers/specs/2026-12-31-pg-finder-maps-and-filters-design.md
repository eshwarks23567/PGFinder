# Maps and filters: design

**Why.** The live site has no checked PGs yet, and every map draws only checked PGs, so the home map and the park maps vanished. Price chips empty the page (no OpenStreetMap PG has a known rent), and nothing narrows a park's 10 km list to the PGs right next to it.

**Goals**
- Maps come back: park pages (side map on desktop, "Map" view on phones) and the place search show every PG as a dot around the park; the home map shows all 16 parks and the PG dots, and still glides to the park the headline names.
- Tapping a dot: name, distance and commute estimate, and a "See on Google Maps" link.
- Distance chips on park and place pages: Within 1 km, 2 km, 5 km (none = all 10 km). They narrow both checked and OpenStreetMap PGs, list and map.
- Gender chips stay as they are (OpenStreetMap PGs match only when their name says so).
- Price and sharing chips filter checked PGs only. OpenStreetMap PGs stay visible under them, headed "Rent not known yet for these".

**Non-goals.** No guessed rents. No new data sources. No map clustering.

**Anti-goals.** A price chip that silently empties the page. Phone numbers from OpenStreetMap anywhere public (dots carry name, distance, links only).

**Approaches considered**
- *Price chips hide rent-unknown PGs* (rejected): with no known rents on the live site, every price chip would show an empty page.
- *Price chips keep rent-unknown PGs, clearly headed* (chosen by the user).
- *Map markers as a GeoJSON circle layer* (not now): fewer DOM nodes, more code. DOM dots are fine for a few hundred PGs; revisit past ~2,000.

**Decided**
- URL value `km` takes 1, 2 or 5; anything else is ignored.
- Chip order in the one scrolling row: distance, gender, price, sharing.
- Dots are small green circles; price pins for checked PGs stay as they are.

**Left to the builder:** dot styling, popup layout, wording of the "no match" hint.
