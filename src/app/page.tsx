import { HomeHero } from "@/components/HomeHero";
import { PageTransition } from "@/components/PageTransition";
import Link from "next/link";
import { PlaceSearch } from "@/components/PlaceSearch";
import { groupByCluster } from "@/lib/format";
import { homePins, listParks } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const parks = await listParks();
  // Area order, so the headline cycles in the same order as the list below it.
  const byArea = groupByCluster(parks).flatMap(([, list]) => list);
  const pins = await homePins();
  return (
    <PageTransition>
      <PlaceSearch />
      <HomeHero parks={byArea} pins={pins} />
      <p className="list-own"><Link href="/list">Own a PG? List it free</Link></p>
    </PageTransition>
  );
}
