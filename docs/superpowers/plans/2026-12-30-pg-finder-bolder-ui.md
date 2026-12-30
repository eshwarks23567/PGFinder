# Bolder UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A bolder home page (rotating park name synced to a map of price pins), results that reveal on scroll, a PG photo slider with an initials fallback, and a four-step review form, using React Bits where it fits.

**Architecture:** React Bits sources are downloaded into `src/components/reactbits/` (excluded from lint, edits marked "PG Finder:"), with their `@hugeicons` icons replaced by inline SVG so no dependency is added. App-specific wrappers live in `src/components/`. Pure logic (pins query, initials, step completeness) is unit-tested; visuals are checked with real-time CDP screenshots.

**Tech Stack:** Next.js 16 App Router, React 19.3, motion 12, MapLibre, vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-pg-finder-bolder-ui-design.md`

## Global Constraints
- No new npm dependencies. Keep `src/components/reactbits/LICENSE.md`.
- Palette tokens and Geist font unchanged; easing `var(--ease)`; all motion has a reduced-motion fallback.
- Nothing glows, pulses or loops except the headline cycling, which stops under reduced motion.
- Content is visible before JavaScript runs (no reveal that starts hidden in server HTML).
- Sources: `https://raw.githubusercontent.com/DavidHDev/react-bits/main/src/ts-default/<Category>/<Name>/<Name>.{tsx,css}`.

## Review Focus
1. Home with zero live parks or zero pins: no crash; map hidden, headline reads "your tech park".
2. Reduced motion: headline does not cycle, map does not fly, slider and stepper do not animate.
3. Review form: values typed on steps 1–3 survive moving back and forth and reach the POST; Next stays disabled until the step is complete; a failed POST shows the error and keeps the answers.
4. PG with no photos, and with a photo that 404s: the initials placeholder shows, no broken-image icon.
5. Hovering/focusing a park row pauses cycling and points headline + map at that park; leaving resumes.

---

### Task 1: Home hero: rotating park name + synced map

**Files:**
- Modify: `src/lib/queries.ts`, `src/lib/queries.test.ts`, `src/components/PgMap.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- Create: `src/components/reactbits/RotatingText.tsx` + `.css` (downloaded), `src/components/HomeHero.tsx`

**Interfaces:**
- Produces: `homePins(): Promise<{ id: number; name: string; lat: number; lng: number; rent: number }[]>` (verified PGs within `PARK_RADIUS_KM` of a live park; `rent` = cheapest room; PGs without rooms skipped).
- Produces: `PgMap` props gain `parks?: Point[]` (extra yellow markers) and `focus?: { lat: number; lng: number } | null` (flyTo, zoom 14, 1200 ms; `jumpTo` under reduced motion; ignored when null).

- [ ] **Step 1: Failing test** in `queries.test.ts`:
```ts
test("home pins are verified PGs near live parks with their cheapest rent", async () => {
  const pins = await homePins();
  expect(pins.length).toBeGreaterThan(0);
  expect(pins.every((p) => p.rent > 0 && Number.isFinite(p.lat))).toBe(true);
  const pg1 = pins.find((p) => p.name === "Sample PG 1")!;
  expect(pg1.rent).toBe(7500);
});
```
- [ ] **Step 2:** `npx vitest run src/lib/queries.test.ts` → FAIL (`homePins` not exported).
- [ ] **Step 3:** Implement `homePins` in `queries.ts` (reuse `haversineKm`, room min rent).
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Download RotatingText; add `PgMap` `parks`/`focus` (keep a map ref; focus in its own effect).
- [ ] **Step 6:** `HomeHero` (client): props `parks: {id,name,cluster,lat,lng,pgCount}[]` (live only), `pins`. Renders h1 "PGs near" + RotatingText (texts = park names, `effect="slide"`, interval 2800, `auto` false while a row is hovered/focused or reduced motion) with `aria-hidden` and an sr-only "your tech park"; lede; map card (`PgMap` pins as price pins linking `/pg/<id>`, `parks`, `focus` = active park); the grouped live park list with `data-active` on the active row; row `onPointerEnter`/`onFocus` → jumpTo(index) + pause, `onPointerLeave`/`onBlur` → resume. Map hidden when no pins.
- [ ] **Step 7:** `page.tsx` uses `HomeHero` (passes `homePins()`); coming-soon section unchanged. CSS: phone map card ~280px; desktop ≥1024px two columns (`minmax(0,1fr) minmax(0,1.1fr)`), map sticky, tall; `.parks a[data-active]` emerald tint; rotating line its own block.
- [ ] **Step 8:** tsc + eslint clean; CDP screenshots phone 390 and desktop 1280; confirm the name changes and map moves (two screenshots 3 s apart, compare `map.getCenter` via EVAL on a `data-center` attribute).
- [ ] **Step 9: Commit** `Home: rotating park name over a map of price pins`.

### Task 2: Results reveal on scroll

**Files:** Create `src/components/Reveal.tsx`; modify `src/app/park/[id]/page.tsx`, `src/app/globals.css`.

- [ ] **Step 1:** `Reveal({ children, i })` (client): after mount, if its box is below the viewport it sets `data-reveal="hidden"` and an IntersectionObserver flips it to `"shown"` once; CSS transitions opacity, translateY(16px) and blur(6px) over 500 ms with `--i` stagger (cap 6). Skipped under reduced motion. Wrap each result card's content.
- [ ] **Step 2:** CDP: cards in view visible immediately; a below-fold card has `data-reveal="hidden"` before scrolling and `"shown"` after `scrollTo`.
- [ ] **Step 3: Commit** `Results: cards reveal as they scroll in`.

### Task 3: PG photo slider with initials fallback

**Files:** Create `src/components/reactbits/Carousel.tsx` + `.css` (downloaded, icons → inline SVG), `src/components/PgPhotos.tsx`; modify `src/lib/format.ts`, `src/lib/format.test.ts`, `src/app/pg/[id]/page.tsx`, `src/app/globals.css`.

- [ ] **Step 1: Failing test** in `format.test.ts`:
```ts
test("initials take the first letters of the first two words", () => {
  expect(initials("Sample PG 1")).toBe("SP");
  expect(initials("  sunrise  ")).toBe("S");
  expect(initials("")).toBe("PG");
});
```
- [ ] **Step 2:** `npx vitest run src/lib/format.test.ts` → FAIL.
- [ ] **Step 3:** `initials(name: string): string` in `format.ts`.
- [ ] **Step 4:** Same → PASS.
- [ ] **Step 5:** `PgPhotos({ name, ids })` (client): no ids → placeholder (initials on `--surface`, 16:9, radius 16). Otherwise Carousel with `indicator="dots"`, `effect="slide"`, `loop`, `draggable`, `theme="light"`, items = `<img>` elements whose `onError` swaps that slide to the placeholder. Replaces the `.photos` block on the PG page.
- [ ] **Step 6:** CDP on `/pg/1?park=1` (its photos 404): placeholder visible, no broken image; `/pg/2?park=1` (no photos): placeholder.
- [ ] **Step 7: Commit** `PG page: photo slider with an initials placeholder`.

### Task 4: Four-step review form

**Files:** Create `src/components/reactbits/Stepper.tsx` + `.css` (downloaded, icons → inline SVG), `src/lib/reviewSteps.ts`, `src/lib/reviewSteps.test.ts`; modify `src/components/ReviewForm.tsx`, `src/app/globals.css`.

**Interfaces:**
- Produces: `type ReviewDraft = { food: number; cleanliness: number; safety: number; depositReturned: "" | "yes" | "no"; text: string; consent: boolean; proof: boolean }` and `stepComplete(step: 1|2|3|4, d: ReviewDraft): boolean`.

- [ ] **Step 1: Failing test** `reviewSteps.test.ts`:
```ts
const blank = { food: 0, cleanliness: 0, safety: 0, depositReturned: "" as const, text: "", consent: false, proof: false };
test("each step is complete only when its own answers are in", () => {
  expect(stepComplete(1, blank)).toBe(false);
  expect(stepComplete(1, { ...blank, food: 4, cleanliness: 3, safety: 5 })).toBe(true);
  expect(stepComplete(2, blank)).toBe(true); // "still living here" is a valid answer
  expect(stepComplete(3, { ...blank, text: "too short" })).toBe(false);
  expect(stepComplete(3, { ...blank, text: "x".repeat(20) })).toBe(true);
  expect(stepComplete(4, { ...blank, proof: true })).toBe(false);
  expect(stepComplete(4, { ...blank, proof: true, consent: true })).toBe(true);
});
```
- [ ] **Step 2:** `npx vitest run src/lib/reviewSteps.test.ts` → FAIL.
- [ ] **Step 3:** Implement `stepComplete` (text uses trimmed length ≥ 20, matching the API's minimum).
- [ ] **Step 4:** Same → PASS.
- [ ] **Step 5:** `ReviewForm`: controlled draft state; Stepper controlled via `step`, `indicator="numbers"`, steps titled "Rate it", "Deposit", "Your words", "Proof"; `nextButtonProps={{ disabled: !stepComplete(step, draft) }}`, `completeButtonText="Send review"` (or "Sending review"), `onFinalStepCompleted` → POST a FormData built from draft + the proof file ref. Scores are radio groups (`fieldset` + `legend`, 1–5 styled as pill buttons). Error shown on step 4 with answers kept; success shows the existing "Review sent" notice.
- [ ] **Step 6:** CDP (signed in): fill steps, go back to 1 and confirm values kept, reach step 4 with Next disabled until consent is ticked.
- [ ] **Step 7: Commit** `Review form: four steps with tap-to-rate`.

### Final
- [ ] Full suite, tsc, eslint; reduced-motion CDP pass on home; one fresh whole-branch review; fix Critical/Important; report.
