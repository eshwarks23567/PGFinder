"use client";
import { useSyncExternalStore } from "react";
import BlurText from "./reactbits/BlurText";

// Read once, at hydration. A page that hydrates late already shows the words (CSS fallback), so replaying the blur would blink.
let late: boolean | undefined;
const isLate = () => (late ??= performance.now() > 1000);
const noop = () => () => {};

/** Page h1 whose words blur in once (React Bits BlurText). Screen readers get the plain text. */
export function Headline({ text }: { text: string }) {
  const skip = useSyncExternalStore(noop, isLate, () => false);
  if (skip) return <h1 className="headline">{text}</h1>;
  return <BlurText as="h1" className="headline" text={text} delay={60} stepDuration={0.3} blur={8} distance={12} trigger="load" />;
}
