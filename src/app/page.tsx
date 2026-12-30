import { HomeHero } from "@/components/HomeHero";
import { PageTransition } from "@/components/PageTransition";
import { WaitlistForm } from "@/components/WaitlistForm";
import { groupByCluster } from "@/lib/format";
import { homePins, listParks } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const parks = await listParks();
  // Area order, so the headline cycles in the same order as the list below it.
  const live = groupByCluster(parks.filter((p) => p.status === "live")).flatMap(([, list]) => list);
  const pins = await homePins();
  const soon = parks.filter((p) => p.status === "coming_soon").sort((a, b) => a.cluster.localeCompare(b.cluster)); // areas A to Z, names stay A to Z inside
  return (
    <PageTransition>
      <HomeHero parks={live} pins={pins} />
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
