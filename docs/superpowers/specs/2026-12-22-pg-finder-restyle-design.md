# PG Finder restyle: deep green, refined

**Why:** the user wants modern fonts, React Bits motion and a more professional colour tone. They picked "Deep green, refined" over navy + amber and charcoal + coral.

## Approaches considered
- **Deep green, refined (picked):** keeps the identity (green, yellow commute box), Geist font, neutral greys, soft cards.
- Navy + amber with Plus Jakarta Sans: trust-first, biggest change.
- Charcoal + coral with Bricolage Grotesque + Inter: lifestyle, most personality.

## Look
- **Colours:** ink `#0f1f17` (text), emerald `#10855f` (buttons, links, selected chips), page `#f6f7f6`, surface `#ffffff` cards on it, line `#e3e7e4`, muted `#56625b`, meter `#ffcf33`, red `#c2410c`. Every text pair at least 4.5:1.
- **Font:** Geist (next/font/google) for everything; headings 600 with slight negative tracking, body 400, numbers tabular. Archivo goes.
- **Surfaces:** results, park rows, key facts, reviews and admin panels become white cards (radius 16, 1px line, very soft shadow) on the light grey page. Header turns white with a hairline and stays sticky.
- **Controls:** buttons radius 12, inputs radius 10, chips stay pills.

## Motion
- **React Bits CountUp (roll mode)** in the yellow meter: minutes roll up like an autorickshaw meter on first view.
- **React Bits BlurText** on page headlines (home, park, PG): words blur in once.
- **Plain CSS** for the rest, so only `motion` is added (React Bits' AnimatedContent/FadeContent need `gsap`): result cards and park rows rise and fade in with a 40ms stagger; pages fade in; hover lifts cards 2px and deepens the shadow; buttons and chips press to 0.98.
- Everything stops under `prefers-reduced-motion` (numbers and words appear at once).
- Content is visible without JavaScript; animations only play on top.

## Unchanged
Layout, copy, data, routes, tests. React Bits files are copied into `src/components/reactbits/` with their licence note.

## Calls left to the builder
Exact shadow values, stagger timing, which admin tables get cards.
