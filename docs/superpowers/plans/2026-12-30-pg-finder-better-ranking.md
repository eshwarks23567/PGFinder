# Better Ranking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 40/30/30 score with vacancy-aware, review-count-weighted, curve-based scoring that responds to the visitor's priority, explains itself with tags, decays stale listings, and counts views/opens/contacts by position.

**Architecture:** All scoring stays pure in `src/lib/rank.ts` (unit-tested). `searchPgs` in `src/lib/queries.ts` gathers the inputs (free-bed rooms, area median rent, per-category review averages). The park page swaps the Sort row for priority chips and shows tags. Measuring adds one `rank_stat` table, a ping route, and an admin table.

**Tech Stack:** Next.js 16, Drizzle + PGlite (migrations in `drizzle/`, generated with `npm run db:generate`), zod 4, vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-pg-finder-better-ranking-design.md`

## Global Constraints
- No new dependencies. No ML. Stored counts carry no visitor id, IP or PG id.
- Weights (commute / budget / rating / food / safety): balanced .4/.3/.3/0/0; commute .65/.2/.15/0/0; price .2/.6/.2/0/0; food .25/.2/.15/.4/0; safety .25/.2/.15/0/.4.
- Rating prior: area average (mean of each row's shown rating; 3.5 if none) worth 5 reviews; resident review weight 3; Google weight 1, count capped at 60, missing count = 10.
- Food/safety: resident category average shrunk to 3.5 with weight 3; none → 0.5.
- Budget: with max rent, `0.8 + 0.2 × (max − rent) / max`; without, `clamp01(0.5 + 1.5 × (median − rent) / median)`, median = cheapest free-bed rent per in-range verified PG, ignoring filters.
- Commute (worse of known am/pm): ≤15 → 1; 15–45 → linear to 0.6; 45–90 → linear to 0; ≥90 → 0; unknown → 0.5.
- Freshness multiplier: ≤30 days → 1; then linear to 0.85 at 90 days; never verified → 0.85.
- Tags, max two, order: "Shortest commute", "Lowest rent", "Top rated by residents", "Best food", "Safest"; best value in list (ties included), only when list has >1 PG; resident-based tags need ≥2 resident reviews. "Full right now" separate.

## Review Focus
1. Filters that leave only full rooms (e.g. sharing=3 at Sample PG 2): PG still listed, last, tagged full, priced from its cheapest matching room.
2. Old links with `sort=rent` / `sort=commute` keep working (map to price / commute priority).
3. Single-result lists: no superlative tags.
4. Ping route with junk input (pos 0, pos 9999, count -1, wrong event): 400, nothing stored.
5. Admin page with no stats yet: empty state, no division by zero.

---

### Task 1: Pure scoring in rank.ts

**Files:** Modify `src/lib/rank.ts`; rewrite `src/lib/rank.test.ts`.

**Interfaces:**
- Produces:
```ts
export type Priority = "balanced" | "commute" | "price" | "food" | "safety";
export type Candidate = {
  id: number; rent: number; amMinutes: number | null; pmMinutes: number | null;
  verifiedAvg: number | null; reviewCount: number; onlineRating: number | null; onlineCount: number | null;
  foodAvg: number | null; safetyAvg: number | null; verifiedAt: Date | null; full: boolean;
};
export type Tag = "Shortest commute" | "Lowest rent" | "Top rated by residents" | "Best food" | "Safest";
export type Ranked<T extends Candidate> = T & { score: number; ratingLabel: RatingLabel; tags: Tag[] };
export function rankPgs<T extends Candidate>(rows: T[], o?: { maxRent?: number; medianRent?: number; priority?: Priority; now?: Date }): Ranked<T>[];
```
  Sorted: PGs with space by score desc, then full PGs by score desc.

- [ ] **Step 1: Failing tests** (replace the file; helper `c()` builds a Candidate with rent 8000, 30/30 min, no ratings, `reviewCount 0`, `verifiedAt: now`, `full: false`):
  - `commute curve`: 10 min → commute part 1; 45 → 0.6; 90 → 0; am 10 / pm 50 uses 50 (≈0.533); null/null → 0.5. (Check via `priority:"commute"` with fixed rating/budget, or export `commuteScore` and test it directly.)
  - `rating weighs review counts`: one resident 5★ (`reviewCount 1`) vs Google 4.4 with `onlineCount 129` → the Google PG has the higher rating part.
  - `budget with max rent`: rent = max → 0.8; rent = 0 share → 1. Without max rent: rent = median → 0.5; rent = 2/3 median → 1; rent = 4/3 median → 0.
  - `freshness`: verified 10 days ago → ×1; 60 days → ×0.925; 90+ days → ×0.85; null → ×0.85.
  - `priorities re-weigh`: two PGs (A cheap/far, B dear/near) → `price` puts A first, `commute` puts B first.
  - `food priority uses resident food scores`: higher `foodAvg` wins under `food`.
  - `full PGs sort last even with the best score`.
  - `tags`: best commute gets "Shortest commute"; ties both get it; single row gets none; "Top rated by residents" needs `reviewCount >= 2`; at most two tags.
- [ ] **Step 2:** `npx vitest run src/lib/rank.test.ts` → FAIL.
- [ ] **Step 3:** Implement per Global Constraints. Export `commuteScore`, `budgetScore`, `freshness` for testing.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Commit** `Ranking: count-weighted ratings, commute curve, fixed budget scale, freshness, priorities, tags`.

### Task 2: searchPgs feeds the new inputs

**Files:** Modify `src/lib/queries.ts`, `src/lib/queries.test.ts`, `src/app/api/pgs/route.ts` (only if types force it).

**Interfaces:**
- Consumes: Task 1 `rankPgs`, `Priority`.
- Produces: `Filters` gains `priority?: Priority` and loses `sort`; `filtersSchema` parses `priority` and maps legacy `sort=rent→price`, `sort=commute→commute`. `SearchResult` gains `full`, `tags`, `foodAvg`, `safetyAvg` (from `Ranked`).

- [ ] **Step 1: Failing tests** in `queries.test.ts` (replace the three sort tests):
  - `rooms without free beds don't set the price`: Sample PG 2 at Infosys → `rent` 10500 (its 8500 room has 0 beds).
  - `a PG with only full matching rooms is listed last and marked full`: `{ sharing: 3 }` → Sample PG 2 present, `full: true`, `rent` 8500, last.
  - `legacy sort links map to priorities`: `filtersSchema.parse({ sort: "rent" }).priority === "price"`; `{ sort: "commute" }` → `"commute"`; `{ priority: "food" }` → `"food"`; junk → undefined.
  - `price priority favours cheaper PGs`: the first result under `price` has rent ≤ the first under `balanced`'s rent, and results carry `tags` arrays.
- [ ] **Step 2:** `npx vitest run src/lib/queries.test.ts` → FAIL.
- [ ] **Step 3:** Implement: room choice uses free-bed rooms; fall back to cheapest matching room with `full: true`; median from all in-range verified PGs' cheapest free-bed room (no filters); `reviewStats` also returns food/safety averages; pass `maxRent`, `medianRent`, `priority` to `rankPgs`; drop the old sort code. `homePins` prices from free-bed rooms (cheapest room if none free).
- [ ] **Step 4:** Same → PASS; then `npx vitest run` whole suite → PASS.
- [ ] **Step 5: Commit** `Search: free-bed prices, full PGs last, area median, priorities`.

### Task 3: Priority chips, tags and positions on the park page

**Files:** Modify `src/app/park/[id]/page.tsx`, `src/lib/chips.ts`, `src/lib/chips.test.ts`, `src/app/globals.css`.

- [ ] **Step 1: Failing test** in `chips.test.ts`: `backToList("1", "priority=food&gender=female&pos=3")` → `"/park/1?gender=female&priority=food"` (LIST_KEYS order: max_rent, gender, sharing, priority; `sort` removed).
- [ ] **Step 2:** `npx vitest run src/lib/chips.test.ts` → FAIL. **Step 3:** update `LIST_KEYS`. **Step 4:** PASS.
- [ ] **Step 5:** Park page: Sort row → "What matters most" row: Balanced (no param), Commute, Price, Food, Safety (`priority=`), radio-like like today's sort. `current` carries `priority` instead of `sort`; hidden input in More filters too. Each card shows up to two tags (`.tag-best`, quiet emerald) and "Full right now" (`.tag-full`, red ink on light red). Card href adds `&pos=<1-based index>`.
- [ ] **Step 6:** CDP: chips switch order (`?priority=price` first card cheaper than balanced first card); Sample PG 2 shows ₹10,500; `?sharing=3` shows Sample PG 2 last with "Full right now"; `?sort=rent` still selects Price.
- [ ] **Step 7: Commit** `Park page: what matters most, ranking tags, full PGs`.

### Task 4: Counting views, opens and contacts by position

**Files:** Modify `src/db/schema.ts`, `src/app/api/pgs/[id]/leads/route.ts`, `src/components/ContactButtons.tsx`, `src/app/pg/[id]/page.tsx`, `src/app/park/[id]/page.tsx`, `src/app/admin/page.tsx`; create `drizzle/0001_*.sql` (generated), `src/lib/rankStats.ts`, `src/lib/rankStats.test.ts`, `src/app/api/rank-stats/route.ts`, `src/components/RankPing.tsx`.

**Interfaces:**
- Produces: table `rank_stat(position int primary key, views int default 0, opens int default 0, contacts int default 0)`.
- `recordViews(count: number)`, `recordOpen(pos: number)`, `recordContact(pos: number)`, `rankStats(): Promise<{ position; views; opens; contacts }[]>` (ascending position). Positions valid 1..50; counts valid 1..50; invalid input throws `RangeError`.

- [ ] **Step 1: Failing test** `rankStats.test.ts` (in-memory db like other tests): `recordViews(3)` twice, `recordOpen(2)`, `recordContact(2)` → stats `[{1,2,0,0},{2,2,1,1},{3,2,0,0}]`; `recordOpen(0)` and `recordViews(51)` reject with RangeError.
- [ ] **Step 2:** `npx vitest run src/lib/rankStats.test.ts` → FAIL.
- [ ] **Step 3:** Schema table; `npm run db:generate`; implement with upserts (`onConflictDoUpdate` incrementing).
- [ ] **Step 4:** Same → PASS.
- [ ] **Step 5:** `POST /api/rank-stats` body `{event:"view",count}` or `{event:"open",pos}` (zod; 400 on junk). `RankPing({ event, n })` client component posts once on mount (`keepalive: true`, errors ignored). Park list renders `<RankPing event="view" n={results.length} />` (list view only); PG page renders `<RankPing event="open" n={pos} />` when `pos` is valid. ContactButtons gets `pos` prop and sends it; leads route calls `recordContact(pos)` when present and valid (after the rate-limit check).
- [ ] **Step 6:** Admin overview: "Ranking" section, table Position / Views / Opens / Contacts / Open rate / Contact rate (rates per view, "–" when views 0); empty state "No list views yet."
- [ ] **Step 7:** curl junk to the route → 400; CDP: park list view then PG open then Call → admin shows counts at that position.
- [ ] **Step 8: Commit** `Measure views, opens and contacts by list position`.

### Final
- [ ] Full suite, tsc, eslint; one fresh whole-branch review; fix Critical/Important; report.
