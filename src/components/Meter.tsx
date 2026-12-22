"use client";
import { useEffect, useRef, useState } from "react";
import CountUp from "./reactbits/CountUp";

/**
 * The yellow commute block: minutes to the park at 9 am. The real number is always in the page (server HTML, print,
 * reduced motion); when the block first scrolls into view it rolls up like an autorickshaw meter (React Bits CountUp).
 */
export function Meter({ minutes }: { minutes: number | null | undefined }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [roll, setRoll] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setRoll(true);
      io.disconnect();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (minutes == null) return <div className="meter pending"><span className="min">Commute pending</span></div>;
  return (
    <div className="meter">
      <span className="min" ref={ref}>{roll ? <CountUp to={minutes} mode="roll" duration={0.9} trigger="load" /> : minutes}</span>{" "}
      <span className="unit">min at 9 am</span>
    </div>
  );
}
