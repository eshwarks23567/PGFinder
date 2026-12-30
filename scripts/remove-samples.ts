import { removeSamples } from "../src/lib/admin";

// Run once real PGs are verified: deletes the invented "Sample PG n" listings from this database.
removeSamples().then((n) => {
  console.log(`Removed ${n} sample PGs.`);
  process.exit(0);
});
