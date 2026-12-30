# PG Finder: better ranking

## Why
The current score is 0.4 commute + 0.3 budget + 0.3 rating. It has these flaws:
- Full rooms still set the price.
- One review counts as much as a hundred.
- Budget is scored relative to the other results.
- Every commute minute weighs the same.
- Nothing tells people why a PG ranks where it does.

The user chose items 1–4 and 6 first, then 7–9, from the list of ideas. Item 5, real monthly cost, is left out. Everything stays a free, explainable formula: no ML.

## Approaches
- **Priorities replace the Sort row (chosen):** one row of chips, Balanced, Commute, Price, Food and Safety. Each choice re-weighs the score.
- **Priorities beside the Sort row (not chosen):** keeps strict sorting, but gives two rows of chips that do overlapping jobs.
- **Measuring (my call):** count list views, card opens and contacts by list position. The counts come from small client-side pings, not server renders, so link prefetching can't inflate them. There is no per-visitor log. Tuning stays a manual job for later, once there is traffic.

## Design

**1. Full PGs**
- Only rooms with free beds set a PG's price and count toward its score.
- A PG with no free bed in any matching room stays in the list, sorted after every PG with space, and tagged "Full right now". Its price shows its cheapest matching room.

**2. Ratings backed by review counts**
- The rating score is a weighted average:
  - It starts from a prior of the area average, worth 5 reviews.
  - Each resident review counts 3.
  - Each Google review counts 1, capped at 60. If a Google rating has no count, it is treated as 10 reviews.
- The card still shows the resident average when there is one, otherwise the Google rating, exactly as today.

**3. Budget on a fixed scale**
- With a budget set: rent at or under the budget scores at least 0.8. The remaining 0.2 rewards the share saved. Rent over budget is already filtered out.
- Without a budget: rent is compared with the median price of PGs around that park, ignoring the visitor's filters. The median scores 0.5; a third cheaper scores 1; a third dearer scores 0.

**4. Commute curve**
- The score uses the worse of the 9am and 6pm trips:
  - up to 15 min: 1;
  - 15 to 45 min: falls to 0.6;
  - 45 to 90 min: falls to 0;
  - unknown: 0.5.

**6. "Why it's ranked here" tags**
- Each card shows up to two tags, in this order: "Shortest commute", "Lowest rent", "Top rated by residents", "Best food", "Safest".
- A tag goes to the PG with the best value in the list for that measure, ties included, and only when the list has more than one PG.
- "Top rated by residents", "Best food" and "Safest" need at least 2 resident reviews.
- "Full right now" is a separate, warning-style tag.

**7. What matters most**
- The Sort row becomes Balanced, Commute, Price, Food and Safety, set by the URL parameter `priority`. Old `sort=commute` and `sort=rent` links map to Commute and Price.

| Priority | Commute | Budget | Rating | Food | Safety |
|---|---|---|---|---|---|
| Balanced | 0.4 | 0.3 | 0.3 | – | – |
| Commute | 0.65 | 0.2 | 0.15 | – | – |
| Price | 0.2 | 0.6 | 0.2 | – | – |
| Food | 0.25 | 0.2 | 0.15 | 0.4 | – |
| Safety | 0.25 | 0.2 | 0.15 | – | 0.4 |

- Food and safety scores are residents' averages for that category, pulled toward 3.5 with a weight of 3 reviews. With no resident reviews they score 0.5.

**8. Freshness**
- A listing last verified up to 30 days ago keeps its full score.
- After that the score shrinks steadily, up to 15% off at 90 days or older, including never-verified listings reached by link.

**9. Measuring**
- A card's link carries its 1-based list position (`pos`).
- The park list pings once per view to count views for positions 1 to n.
- A PG page opened with `pos` pings once to count an open.
- A call or WhatsApp tap with `pos` counts a contact.
- The counts live in one table keyed by position. The admin overview shows views, opens and contacts by position, with open and contact rates.

## Constraints
- No new dependencies.
- Map pins and the desktop map follow the same ranked order.
- Only position counts are stored. There is no visitor ID, IP address or PG ID in the new table.

## Non-goals
Real monthly cost (item 5), automatic weight tuning, and per-visitor personalisation.

## Left to the builder
Exact tag styling, and the admin table layout.
