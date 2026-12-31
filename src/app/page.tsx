import { HomeHero } from "@/components/HomeHero";
import { PageTransition } from "@/components/PageTransition";
import Link from "next/link";
import { PlaceSearch } from "@/components/PlaceSearch";
import { groupByCluster } from "@/lib/format";
import { publicLeadSpots } from "@/lib/callLeads";
import { haversineKm, PARK_RADIUS_KM } from "@/lib/commute";
import { homePins, listParks } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const parks = await listParks();
  // Area order, so the headline cycles in the same order as the list below it.
  const byArea = groupByCluster(parks).flatMap(([, list]) => list);
  const pins = await homePins();
  // Real PGs from OpenStreetMap (no rent known, so dots, not price pins), only those some park page lists.
  const dots = (await publicLeadSpots()).filter((d) => parks.some((p) => haversineKm(d, p) <= PARK_RADIUS_KM));
  return (
    <PageTransition>
      <PlaceSearch />
      <HomeHero parks={byArea} pins={pins} dots={dots} />
      <p className="list-own"><Link href="/list">Own a PG? List it free</Link></p>
    </PageTransition>
  );
}
