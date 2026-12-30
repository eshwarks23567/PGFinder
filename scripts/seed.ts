import { getDb } from "../src/db";
import { seed } from "../src/db/seed";

getDb().then(seed).then(() => console.log(process.env.DATABASE_URL
  ? "Added any missing tech parks (no sample data on a real database)."
  : "Seeded local database (.pglite).")).then(() => process.exit(0)); // a Postgres connection would keep it running
