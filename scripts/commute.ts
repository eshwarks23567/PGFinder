import { refreshCommutes } from "../src/lib/commute";

if (process.env.CI && !process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Add it under GitHub -> Settings -> Secrets -> Actions.");
  process.exit(1);
}

refreshCommutes({ force: process.argv.includes("--force") }).then((n) => {
  console.log(`Wrote ${n} commute rows.`);
  process.exit(0);
});
