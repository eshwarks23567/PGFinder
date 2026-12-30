import { count, ne } from "drizzle-orm";
import { getDb } from "../src/db";
import { callLead } from "../src/db/schema";
import { refreshCallLeads } from "../src/lib/callLeads";

// Fills the admin call list (and the public "PGs by area") from OpenStreetMap: one Overpass request.
// --if-needed: skip once a refresh has filled areas, so deploys don't call Overpass every time. (Rows OpenStreetMap
// stopped returning keep an empty area, so "every row has one" would never hold.)
(async () => {
  if (process.argv.includes("--if-needed")) {
    const db = await getDb();
    const [{ n }] = await db.select({ n: count() }).from(callLead).where(ne(callLead.area, ""));
    if (n > 0) {
      console.log(`Call list already has ${n} PGs with their area.`);
      process.exit(0);
    }
  }
  const r = await refreshCallLeads();
  console.log("error" in r ? r.error : `Found ${r.added} new, updated ${r.updated}.`);
  process.exit(0); // an OpenStreetMap outage must not fail a deploy
})();
