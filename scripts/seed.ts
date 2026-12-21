import { getDb } from "../src/db";
import { seed } from "../src/db/seed";

getDb().then(seed).then(() => console.log("Seeded local database (.pglite)."));
