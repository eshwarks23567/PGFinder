# PG Finder: bolder UI with React Bits

## Why
The user asked for a better-looking UI that uses more of React Bits, and chose the bolder of the two directions offered. The home page is currently a heading over a plain list; the PG page shows a large empty gap when photos fail; the review form is one long form; results appear all at once.

## Approaches
- **Bolder (chosen by the user):** the home headline cycles through park names over a large map of price pins, kept in sync with each other.
- **Calm (not chosen):** a subtle dot-grid background behind the home heading and a cursor glow on park cards.
- **How it's built (my call):** copy React Bits components into `src/components/reactbits/` as before, choosing only ones that run on `motion` (already installed) or on no library at all. That rules out the GSAP-based ones (AnimatedContent, ScrollReveal), so no new dependency is added. Each of my edits is marked "PG Finder:".

## Design

**Home (the main change)**
- The headline reads "PGs near" with the park name underneath cycling through the live parks (React Bits **RotatingText**). The cycling name is hidden from screen readers. The h1 reads "PGs near your tech park" to them.
- A large map (the existing `PgMap`) shows every PG as a price pin and every live park as a yellow marker. Each time the name changes, the map glides to that park and its row in the park list lights up. Hovering or focusing a park row pauses the cycling and moves the headline and map to that park.
- Phone: headline, then a map card about 280px tall, then the park list and the coming-soon waitlist as now.
- Desktop: two columns. The headline and park list sit on the left; the map sits on the right, tall and sticky, like the park page.
- Tapping a pin opens its popup with a link to the PG.
- Reduced motion: no cycling (the line reads "your tech park") and no gliding; the map fits all pins.
- Coming-soon parks never appear in the cycle, because they have no PGs yet.

**Results list**
- Cards fade and rise in as they scroll into view (React Bits **FadeContent**, a short blur fade). Cards already on screen when the page loads are shown at once, so nothing is hidden before JavaScript runs.

**PG page**
- Photos become a swipeable slider with dots (React Bits **Carousel**).
- No photos, or a photo that fails to load, shows a tidy placeholder with the PG's initials instead of a broken image.

**Review form**
- Four steps with a progress indicator and Back/Next buttons (React Bits **Stepper**):
  1. Rate it: food, cleanliness and safety as tappable 1–5 buttons instead of dropdowns.
  2. Deposit.
  3. Your words.
  4. Proof of stay, consent, and Send.
- Next checks only that step's fields.
- Every step stays in the page, hidden when it isn't the current one, so the form still sends every answer.

## Constraints
- No new dependencies. The MIT + Commons Clause licence file stays with the copied code.
- Keep the existing deep-green palette, Geist font, view transitions and reduced-motion support.
- Nothing glows, pulses or loops on its own, except the headline cycling, which stops under reduced motion.

## Non-goals
Changing the colours or font, adding new pages, or changing the data model or ranking.

## Left to the builder
Animation timings within the existing easing curve; exact map heights; the placeholder's look within the palette.
