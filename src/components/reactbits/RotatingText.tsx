// React Bits RotatingText (https://reactbits.dev), MIT + Commons Clause, see LICENSE.md.
// PG Finder: trimmed to the one path the app uses: words slide up inside a highlighted block that springs to each
// text's width, auto-advancing, with jumpTo for the home hero.
'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  animate,
  useMotionValue,
  useReducedMotion,
  type AnimationPlaybackControls,
  type Transition
} from 'motion/react';

import './RotatingText.css';

export interface RotatingTextRef {
  jumpTo: (index: number) => void;
}

type RotatingTextProps = {
  texts: string[];
  auto?: boolean;
  rotationInterval?: number;
  staggerDuration?: number; // seconds between words
  highlightColor?: string;
  textColor?: string;
  onNext?: (index: number) => void;
};

const SLIDE: Transition = { type: 'spring', damping: 25, stiffness: 300 };
const WIDTH_SPRING: Transition = { type: 'spring', damping: 34, stiffness: 320 };
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const RotatingText = forwardRef<RotatingTextRef, RotatingTextProps>(function RotatingText(
  { texts, auto = true, rotationInterval = 2000, staggerDuration = 0, highlightColor = '#a855f7', textColor = '#0b0b0c', onNext },
  ref
) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const contentRef = useRef<HTMLSpanElement | null>(null);
  const width = useMotionValue<number | string>('auto');
  const reduceMotion = useReducedMotion();
  const last = Math.max(texts.length - 1, 0);
  const active = Math.min(index, last);

  const goTo = useCallback((i: number) => {
    if (i === indexRef.current) return;
    indexRef.current = i;
    setIndex(i);
    onNextRef.current?.(i);
  }, []);

  useImperativeHandle(ref, () => ({ jumpTo: (i: number) => goTo(Math.max(0, Math.min(i, last))) }), [goTo, last]);

  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(() => goTo(indexRef.current < last ? indexRef.current + 1 : 0), rotationInterval);
    return () => clearTimeout(id);
  }, [auto, rotationInterval, active, last, goTo]);

  // The highlight springs to the width of each new text (jumps there on first paint and with reduced motion).
  useIsomorphicLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return undefined;
    let controls: AnimationPlaybackControls | null = null;
    let settled = false;
    const fit = () => {
      const target = content.offsetWidth + 1;
      controls?.stop();
      if (!settled || reduceMotion) {
        settled = true;
        width.set(target);
        return;
      }
      controls = animate(width, target, WIDTH_SPRING);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(content);
    return () => {
      observer.disconnect();
      controls?.stop();
    };
  }, [reduceMotion, width]);

  const words = (texts[active] ?? '').split(' ');
  return (
    <MotionConfig reducedMotion="user">
      <motion.span className="text-rotate text-rotate-highlight" style={{ width, backgroundColor: highlightColor, color: textColor }}>
        <span className="sr-only">{texts[active]}</span>
        <span ref={contentRef} className="text-rotate-highlight-content">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={active} className="text-rotate" aria-hidden="true">
              {words.map((word, i) => (
                <span key={i} className="text-rotate-word">
                  <motion.span
                    className="text-rotate-element"
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: '-120%', opacity: 0 }}
                    transition={{ ...SLIDE, delay: i * staggerDuration }}
                  >
                    {word}
                  </motion.span>
                  {i < words.length - 1 && <span className="text-rotate-space"> </span>}
                </span>
              ))}
            </motion.span>
          </AnimatePresence>
        </span>
      </motion.span>
    </MotionConfig>
  );
});

export default RotatingText;
