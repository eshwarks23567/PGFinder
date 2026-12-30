// From React Bits (https://reactbits.dev), MIT + Commons Clause, see LICENSE.md here.
// PG Finder: trimmed to the one path the app uses (words, "blur" effect from the top, on load, once).
'use client';

import { motion, MotionConfig } from 'motion/react';

type BlurTextProps = {
  as?: 'p' | 'h1' | 'h2';
  text: string;
  className?: string;
  delay?: number; // ms between words
  stepDuration?: number;
  blur?: number;
  distance?: number;
};

export default function BlurText({ as: Tag = 'p', text, className, delay = 200, stepDuration = 0.35, blur = 10, distance = 50 }: BlurTextProps) {
  const words = text.split(' ');
  const duration = stepDuration * 2;
  return (
    <MotionConfig reducedMotion="user">
      <Tag className={className} style={{ display: 'flex', flexWrap: 'wrap' }}>
        <span className="sr-only">{text}</span>
        {words.map((word, i) => {
          const wait = (i * delay) / 1000;
          return (
            <motion.span
              key={i}
              aria-hidden="true"
              style={{ display: 'inline-block', willChange: 'transform, filter, opacity' }}
              initial={{ filter: `blur(${blur}px)`, opacity: 0, y: -distance }}
              animate={{ filter: 'blur(0px)', opacity: 1, y: 0 }}
              transition={{ duration, delay: wait, ease: 'linear', y: { type: 'spring', visualDuration: duration / 2, bounce: 0.35, delay: wait } }}
            >
              {i < words.length - 1 ? `${word}\u00A0` : word}
            </motion.span>
          );
        })}
      </Tag>
    </MotionConfig>
  );
}
