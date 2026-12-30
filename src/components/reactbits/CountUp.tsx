// From React Bits (https://reactbits.dev), MIT + Commons Clause, see LICENSE.md here.
// PG Finder: trimmed to the one path the app uses: "roll" mode from 0 to a whole number, started on mount.
'use client';

import { animate, cubicBezier } from 'motion/react';
import { useEffect, useRef, type CSSProperties } from 'react';

const CELL = 1.2;
const STAGGER = 0.07;
const ease = cubicBezier(0.33, 1, 0.68, 1);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mod10 = (v: number) => ((v % 10) + 10) % 10;
const SLOT: CSSProperties = { display: 'inline-block', height: `${CELL}em`, lineHeight: `${CELL}em`, position: 'relative', overflow: 'hidden' };

/** Rolls 0 → to like a meter, one turning column per digit; columns left of the ones digit slide in as they start. */
export default function CountUp({ to, duration = 2 }: { to: number; duration?: number }) {
  const end = Math.max(0, Math.round(to));
  const digits = String(end).split('').map(Number);
  const boxes = useRef<(HTMLSpanElement | null)[]>([]);
  const strips = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const ds = String(end).split('').map(Number);
    const n = ds.length;
    const cols = ds.map((d, i) => {
      const place = n - 1 - i;
      // Low columns spin extra turns (up to 3) so the ones digit visibly races; high columns turn once at most.
      const turns = Math.min(Math.floor(end / 10 ** (place + 1)), Math.max(0, 3 - place));
      const box = boxes.current[i];
      return { delta: d + 10 * turns, enter: place > 0, base: 0, box, strip: strips.current[i], width: box?.scrollWidth ?? 0 };
    });
    const stagger = n > 1 ? Math.min(STAGGER, (duration * 0.4) / (n - 1)) : 0;
    const span = Math.max(0.001, duration - stagger * (n - 1));
    const render = (t: number) => cols.forEach((c, i) => {
      if (!c.strip) return;
      const u = clamp01((t - i * stagger) / span);
      const pos = c.delta * ease(u);
      const base = Math.floor(pos);
      if (base !== c.base) {
        c.base = base;
        c.strip.childNodes.forEach((cell, k) => { cell.textContent = String(mod10(base + k - 1)); });
      }
      c.strip.style.transform = `translateY(${(-(1 + pos - base) * CELL).toFixed(4)}em)`;
      if (c.enter && c.box) {
        const done = u >= 1;
        const p = smooth(0, 0.45, u);
        c.box.style.width = done ? '' : `${(p * c.width).toFixed(2)}px`;
        c.box.style.opacity = done ? '' : p.toFixed(3);
      }
    });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return render(Infinity);
    const controls = animate(0, duration, { duration, ease: 'linear', onUpdate: render, onComplete: () => render(Infinity) });
    return () => controls.stop();
  }, [end, duration]);

  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      <span aria-hidden="true" style={{ display: 'inline-flex', whiteSpace: 'pre', userSelect: 'none' }}>
        {digits.map((_, i) => (
          <span key={i} ref={(el) => { boxes.current[i] = el; }} style={i < digits.length - 1 ? { ...SLOT, width: 0, opacity: 0 } : SLOT}>
            <span ref={(el) => { strips.current[i] = el; }} style={{ display: 'flex', flexDirection: 'column', transform: `translateY(${-CELL}em)` }}>
              {[9, 0, 1, 2].map((v) => <span key={v} style={{ height: `${CELL}em` }}>{v}</span>)}
            </span>
          </span>
        ))}
      </span>
      <span className="sr-only">{end}</span>
    </span>
  );
}
