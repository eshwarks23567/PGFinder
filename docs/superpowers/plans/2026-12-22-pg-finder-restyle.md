# PG Finder Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Geist font, refined deep-green palette, white cards on a grey page, React Bits CountUp and BlurText, CSS entrances.

**Spec:** docs/superpowers/specs/2026-12-22-pg-finder-restyle-design.md

## Global Constraints
- Only new dependency: `motion`. React Bits files live in `src/components/reactbits/`, edits marked `PG Finder:`.
- Without JavaScript the real minutes and headlines show (noscript style).
- `prefers-reduced-motion` stops every animation.
- Edit files with ₹ or ★ through Edit/Write or Python with UTF-8, never PowerShell Get-Content.

## Review Focus
- Meter shows real minutes for screen readers and without JS; "Commute pending" still works.
- Headline stays a real h1 (one per page).
- Text contrast of the new muted and emerald on white and on the grey page.
- Sticky header does not cover the anchor targets (#reviews, #online).
- Card hover lift doesn't fire on touch scroll (hover media query).

### Task 1: Components
`Meter` uses CountUp (roll, trigger view) with a noscript fallback; `Headline` client wrapper renders BlurText as h1 on home, park and PG pages.

### Task 2: Styles and font
`layout.tsx` switches to Geist, theme colour `#ffffff` (matches the white header), noscript style; `globals.css` new tokens, cards, sticky header, keyframes with `--i` stagger, reduced-motion block.

### Final
tsc, lint, full suite, 500 px screenshots of home, park, map, PG, admin; one fresh reviewer; offer merge.
