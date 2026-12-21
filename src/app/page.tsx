import Link from "next/link";
import { WaitlistForm } from "@/components/WaitlistForm";
import { listParks } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const parks = await listParks();
  const live = parks.filter((p) => p.status === "live");
  const soon = parks.filter((p) => p.status === "coming_soon");
  return (
    <>
      <section className="hero">
        <h1>Where do you work?</h1>
        <p className="lede">
          Pick your tech park. We rank the PGs around it by real rush-hour commute, rent and what verified residents say.
        </p>
        <ul className="parks">
          {live.map((p) => (
            <li key={p.id}>
              <Link href={`/park/${p.id}`}>
                {p.name}
                <span className="count">{p.pgCount === 0 ? "No PGs yet" : `${p.pgCount} ${p.pgCount === 1 ? "PG" : "PGs"}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {soon.length > 0 && (
        <section>
          <h2>Coming soon</h2>
          <p className="muted small">We&apos;re starting with Electronic City. Pick your park and we&apos;ll tell you when it&apos;s ready.</p>
          <WaitlistForm parks={soon.map((p) => ({ id: p.id, name: p.name }))} />
        </section>
      )}
    </>
  );
}
