"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * A list item that fades, rises and un-blurs the first time it scrolls into view (in the spirit of React Bits FadeContent,
 * whose current version needs GSAP). Items already on screen at load, and everything without JavaScript or with reduced
 * motion, are simply shown: the hidden state is only ever set in the browser, for items still below the fold.
 */
export function RevealItem({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < innerHeight) return;
    el.dataset.reveal = "hidden";
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.dataset.reveal = "shown";
      io.disconnect();
    }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <li ref={ref} style={style}>{children}</li>;
}
