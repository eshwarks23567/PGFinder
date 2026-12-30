// React Bits Carousel (https://reactbits.dev), MIT + Commons Clause, see LICENSE.md.
// PG Finder: trimmed to the one path the photo slider uses: your own slides, slide effect, dots, light, no frame.
// Kept: the spring, drag with momentum, horizontal wheel, keyboard, loop. Dropped: autoplay, other effects and
// indicators, arrows, round cards, dark theme.
'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';

import './Carousel.css';

export interface CarouselProps {
  items: ReactElement[];
  aspectRatio?: number;
  gap?: number;
  radius?: number;
  loop?: boolean;
  draggable?: boolean;
}

type Settings = { count: number; width: number; bleed: number; inset: number; cardWidth: number; span: number; loop: boolean; draggable: boolean };

type Drag = { id: number; x: number; y: number; p: number; from: number; moved: boolean; samples: [number, number][] };

type Engine = { goTo: (index: number) => void; step: (direction: number) => void; sync: () => void };

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const STIFFNESS = 150;
const DAMPING = 24;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const wrap = (value: number, count: number) => ((value % count) + count) % count;
const nearest = (offset: number, count: number) => wrap(offset + count / 2, count) - count / 2;

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const edgeMask = (size: number) => {
  const stops = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(t => [smootherstep(t).toFixed(3), (t * size).toFixed(1)]);
  const left = stops.map(([alpha, x]) => `rgba(0, 0, 0, ${alpha}) ${x}px`);
  const right = [...stops].reverse().map(([alpha, x]) => `rgba(0, 0, 0, ${alpha}) calc(100% - ${x}px)`);
  return `linear-gradient(to right, ${[...left, ...right].join(', ')})`;
};

const band = (value: number, max: number) => {
  if (value < 0) return -0.3 * (1 - Math.exp(value / 0.55));
  if (value > max) return max + 0.3 * (1 - Math.exp((max - value) / 0.55));
  return value;
};

const pose = (index: number, position: number, s: Settings) => {
  const offset = s.loop ? nearest(index - position, s.count) : index - position;
  const x = offset * s.span;
  return {
    transform: `translate3d(${x}px, 0, 0)`,
    visible: x > -(s.inset + s.cardWidth + 2) && x < s.width + s.bleed * 2 - s.inset + 2,
    layer: 10 - Math.min(9, Math.round(Math.abs(offset) * 2))
  };
};

export default function Carousel({ items, aspectRatio = 1.25, gap = 16, radius = 12, loop = false, draggable = true }: CarouselProps) {
  const count = items.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const engineRef = useRef<Engine | null>(null);
  const [width, setWidth] = useState(300);
  const [active, setActive] = useState(0);

  const cardWidth = Math.max(40, width);
  const cardHeight = cardWidth / clamp(aspectRatio, 0.3, 4);
  const bleed = Math.round(Math.min(48, cardWidth * 0.12));
  const inset = bleed + (width - cardWidth) / 2;
  const settings: Settings = {
    count,
    width,
    bleed,
    inset,
    cardWidth,
    span: cardWidth + Math.max(0, gap),
    loop: loop && count > 1,
    draggable: draggable && count > 1
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    if (!root || !stage || !viewport) return undefined;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const state = {
      p: 0,
      v: 0,
      target: 0,
      shown: 0,
      drag: null as Drag | null,
      wheeling: false,
      wheelTimer: 0 as number,
      suppress: false,
      last: 0
    };
    let raf = 0;
    let alive = true;

    const unit = (s: Settings) => s.span;
    const limit = (s: Settings, value: number) => (s.loop ? value : clamp(value, 0, s.count - 1));

    const apply = () => {
      const s = settingsRef.current;
      for (let i = 0; i < s.count; i++) {
        const slide = slideRefs.current[i];
        if (!slide) continue;
        const next = pose(i, state.p, s);
        slide.style.transform = next.transform;
        slide.style.visibility = next.visible ? 'visible' : 'hidden';
        slide.style.zIndex = String(next.layer);
      }
    };

    const announce = () => {
      const s = settingsRef.current;
      if (!s.count) return;
      const index = s.loop ? wrap(Math.round(state.target), s.count) : clamp(Math.round(state.target), 0, s.count - 1);
      if (index === state.shown) return;
      state.shown = index;
      setActive(index);
    };

    const tick = (now: number) => {
      raf = 0;
      if (!alive) return;
      const s = settingsRef.current;
      const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;
      let busy = false;
      if (!state.drag?.moved && !state.wheeling) {
        if (reduce) {
          state.p = state.target;
          state.v = 0;
        } else {
          const steps = Math.ceil(dt * 240);
          const h = dt / steps;
          for (let k = 0; k < steps; k++) {
            state.v += (STIFFNESS * (state.target - state.p) - DAMPING * state.v) * h;
            state.p += state.v * h;
          }
          if (Math.abs(state.target - state.p) < 0.0004 && Math.abs(state.v) < 0.004) {
            state.p = state.target;
            state.v = 0;
          } else {
            busy = true;
          }
        }
        if (!busy && s.loop && s.count) {
          state.target = wrap(Math.round(state.target), s.count);
          state.p = state.target;
        }
      }
      apply();
      if (busy) raf = requestAnimationFrame(tick);
      else state.last = 0;
    };

    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(tick);
    };

    const moveTo = (target: number) => {
      state.target = target;
      announce();
      apply();
      wake();
    };

    const step = (direction: number) => {
      const s = settingsRef.current;
      if (s.count < 2) return;
      const next = Math.round(state.target) + direction;
      moveTo(s.loop ? next : clamp(next, 0, s.count - 1));
    };

    const goTo = (index: number) => {
      const s = settingsRef.current;
      if (!s.count) return;
      const goal = clamp(Math.round(index), 0, s.count - 1);
      const current = Math.round(state.target);
      moveTo(s.loop ? current + nearest(goal - wrap(current, s.count), s.count) : goal);
    };

    const onPointerDown = (event: PointerEvent) => {
      const s = settingsRef.current;
      if (!s.draggable || (event.pointerType === 'mouse' && event.button !== 0)) return;
      state.drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        p: state.p,
        from: 0,
        moved: false,
        samples: []
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = state.drag;
      if (!drag || event.pointerId !== drag.id) return;
      const s = settingsRef.current;
      if (!drag.moved) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          state.drag = null;
          return;
        }
        drag.moved = true;
        drag.x = event.clientX;
        drag.p = state.p;
        drag.from = Math.round(state.target);
        viewport.setPointerCapture?.(event.pointerId);
        viewport.dataset.dragging = 'true';
      }
      const raw = drag.p - (event.clientX - drag.x) / unit(s);
      state.p = s.loop ? raw : band(raw, s.count - 1);
      state.v = 0;
      state.target = Math.round(limit(s, state.p));
      drag.samples.push([event.timeStamp, event.clientX]);
      if (drag.samples.length > 8) drag.samples.shift();
      announce();
      apply();
    };

    const onPointerUp = (event: PointerEvent) => {
      const drag = state.drag;
      if (!drag || event.pointerId !== drag.id) return;
      state.drag = null;
      delete viewport.dataset.dragging;
      if (!drag.moved) {
        wake();
        return;
      }
      state.suppress = true;
      window.setTimeout(() => {
        state.suppress = false;
      }, 0);
      const s = settingsRef.current;
      const sample: [number, number] = drag.samples.find(([time]) => event.timeStamp - time < 90) ?? [
        event.timeStamp,
        event.clientX
      ];
      const elapsed = Math.max(16, event.timeStamp - sample[0]);
      const velocity = clamp(((sample[1] - event.clientX) / elapsed) * (1000 / unit(s)), -12, 12);
      const travelled = state.p - drag.from;
      let target = Math.round(state.p + velocity * 0.2);
      if (target === drag.from) {
        if (Math.abs(velocity) > 0.8) target += Math.sign(velocity);
        else if (Math.abs(travelled) > 0.18) target += Math.sign(travelled);
      }
      if (!s.loop) target = clamp(target, 0, s.count - 1);
      const inside = s.loop || (state.p >= 0 && state.p <= s.count - 1);
      state.v = inside ? velocity : 0;
      moveTo(target);
    };

    const onClickCapture = (event: MouseEvent) => {
      if (!state.suppress) return;
      event.preventDefault();
      event.stopPropagation();
      state.suppress = false;
    };

    const onWheel = (event: WheelEvent) => {
      const s = settingsRef.current;
      if (!s.draggable || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const raw = state.p + event.deltaX / unit(s);
      state.p = s.loop ? raw : clamp(raw, -0.15, s.count - 0.85);
      state.v = 0;
      state.wheeling = true;
      state.target = Math.round(limit(s, state.p));
      announce();
      apply();
      window.clearTimeout(state.wheelTimer);
      state.wheelTimer = window.setTimeout(() => {
        state.wheeling = false;
        moveTo(Math.round(limit(settingsRef.current, state.p)));
      }, 120);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.isContentEditable) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
      const s = settingsRef.current;
      const keys: Record<string, () => void> = {
        ArrowRight: () => step(1),
        ArrowLeft: () => step(-1),
        Home: () => goTo(0),
        End: () => goTo(s.count - 1)
      };
      if (!keys[event.key]) return;
      event.preventDefault();
      keys[event.key]();
    };

    const resizeObserver = new ResizeObserver(entries => {
      const box = entries[entries.length - 1]?.contentRect;
      if (box) setWidth(Math.max(1, Math.round(box.width)));
    });
    resizeObserver.observe(stage);

    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove);
    viewport.addEventListener('pointerup', onPointerUp);
    viewport.addEventListener('pointercancel', onPointerUp);
    viewport.addEventListener('click', onClickCapture, true);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    root.addEventListener('keydown', onKeyDown);

    engineRef.current = {
      goTo,
      step,
      sync: () => {
        const s = settingsRef.current;
        if (!s.loop && s.count) {
          state.target = clamp(Math.round(state.target), 0, s.count - 1);
          state.p = clamp(state.p, -0.3, s.count - 0.7);
        }
        announce();
        apply();
        wake();
      }
    };
    engineRef.current.sync();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(state.wheelTimer);
      engineRef.current = null;
      resizeObserver.disconnect();
      viewport.removeEventListener('pointerdown', onPointerDown);
      viewport.removeEventListener('pointermove', onPointerMove);
      viewport.removeEventListener('pointerup', onPointerUp);
      viewport.removeEventListener('pointercancel', onPointerUp);
      viewport.removeEventListener('click', onClickCapture, true);
      viewport.removeEventListener('wheel', onWheel);
      root.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    engineRef.current?.sync();
  });

  const mask = edgeMask(inset);

  return (
    <div
      ref={rootRef}
      className="carousel-container"
      style={{ '--carousel-radius': `${Math.max(0, radius)}px` } as CSSProperties}
      role="region"
      aria-roledescription="carousel"
      aria-label="Carousel"
      tabIndex={0}
    >
      <div ref={stageRef} className="carousel-stage">
        <div
          ref={viewportRef}
          className="carousel-viewport"
          data-draggable={settings.draggable ? 'true' : undefined}
          aria-live="polite"
          style={{ height: cardHeight, marginInline: -bleed, overflowX: 'clip', maskImage: mask, WebkitMaskImage: mask }}
        >
          {items.map((item, index) => {
            const initial = pose(index, active, settings);
            return (
              <div
                key={item.key ?? index}
                ref={element => {
                  slideRefs.current[index] = element;
                }}
                className="carousel-slide"
                style={{
                  left: inset,
                  width: cardWidth,
                  height: cardHeight,
                  transform: initial.transform,
                  visibility: initial.visible ? 'visible' : 'hidden',
                  zIndex: initial.layer
                }}
                data-current={index === active ? 'true' : undefined}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${count}`}
                onClick={() => {
                  if (index !== active) engineRef.current?.goTo(index);
                }}
              >
                <div className="carousel-card">{item}</div>
              </div>
            );
          })}
        </div>
      </div>

      {count > 1 && (
        <div className="carousel-dots" style={{ width: cardWidth }}>
          {items.map((_, index) => (
            <button
              key={index}
              type="button"
              className={`carousel-dot${index === active ? ' is-active' : ''}`}
              aria-label={`Go to slide ${index + 1}`}
              aria-current={index === active ? 'true' : undefined}
              onClick={() => engineRef.current?.goTo(index)}
            >
              <span className="carousel-dot-mark" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
