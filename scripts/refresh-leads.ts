import { count } from "drizzle-orm";
import { getDb } from "../src/db";
import { callLead } from "../src/db/schema";
import { refreshCallLeads } from "../src/lib/callLeads";

// Fills the admin call list (and the public "not confirmed yet" PGs) from OpenStreetMap: one Overpass request.
// --if-empty: skip when the list already has rows, so deploys don't call Overpass every time.
(async () => {
  if (process.argv.includes("--if-empty")) {
    const [{ n }] = await (await getDb()).select({ n: count() }).from(callLead);
    if (n > 0) {
      console.log(`Call list already has ${n} PGs.`);
      process.exit(0);
    }
  }
  const r = await refreshCallLeads();
  console.log("error" in r ? r.error : `Found ${r.added} new, updated ${r.updated}.`);
  process.exit(0); // an OpenStreetMap outage must not fail a deploy
})();
