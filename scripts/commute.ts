import { refreshCommutes } from "../src/lib/commute";

refreshCommutes({ force: process.argv.includes("--force") }).then((n) => {
  console.log(`Wrote ${n} commute rows.`);
  process.exit(0);
});
