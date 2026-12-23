import Link from "next/link";
import { Headline } from "@/components/Headline";
import { PageTransition } from "@/components/PageTransition";
import { WaitlistForm } from "@/components/WaitlistForm";
import { groupByCluster } from "@/lib/format";
import { listParks } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const parks = await listParks();
  const live = groupByCluster(parks.filter((p) => p.status === "live"));
  const soon = parks.filter((p) => p.status === "coming_soon").sort((a, b) => a.cluster.localeCompare(b.cluster)); // areas A to Z, names stay A to Z inside
  let i = 0; // one stagger across every live row
  return (
    <PageTransition>
      <section className="hero">
        <Headline text="Where do you work?" />
        <p className="lede">
          Pick your tech park. We rank the PGs around it by commute time, rent and what verified residents say.
        </p>
        {live.map(([area, list]) => (
          <div key={area}>
            <h2 className="area">{area}</h2>
            <ul className="parks">
              {list.map((p) => (
                <li key={p.id} style={{ "--i": i++ } as React.CSSProperties}>
                  <Link href={`/park/${p.id}`} transitionTypes={["nav-forward"]}>
                    {p.name}
                    <span className="count">{p.pgCount === 0 ? "No PGs yet" : `${p.pgCount} ${p.pgCount === 1 ? "PG" : "PGs"}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {soon.length > 0 && (
        <section id="waitlist">
          <h2>Coming soon</h2>
          <p className="muted small">We&apos;re starting with Electronic City. Pick your park and we&apos;ll tell you when it&apos;s ready.</p>
          <WaitlistForm parks={soon.map((p) => ({ id: p.id, name: p.name, cluster: p.cluster }))} />
        </section>
      )}
    </PageTransition>
  );
}
