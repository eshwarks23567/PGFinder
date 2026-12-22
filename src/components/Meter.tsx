"use client";
import { useSyncExternalStore } from "react";
import CountUp from "./reactbits/CountUp";

const noop = () => () => {};
/** false in the server HTML and until hydration, then true. */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/** The yellow commute block: minutes to the park at 9 am, rolling up like an autorickshaw meter once the page is live. */
export function Meter({ minutes }: { minutes: number | null | undefined }) {
  const hydrated = useHydrated();
  if (minutes == null) return <div className="meter pending"><span className="min">Commute pending</span></div>;
  return (
    <div className="meter">
      {/* Before hydration (and without JavaScript) the real number shows, never CountUp's starting 0. */}
      <span className="min">{hydrated ? <CountUp to={minutes} mode="roll" duration={0.9} /> : minutes}</span>{" "}
      <span className="unit">min at 9 am</span>
    </div>
  );
}
