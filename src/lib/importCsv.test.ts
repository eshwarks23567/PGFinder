import { beforeAll, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { commute, pg, room } from "@/db/schema";
import { CSV_HEADER, parseCsv, previewImport, runImport } from "./importCsv";

const row = (name: string, o: Partial<Record<string, string>> = {}) => {
  const v: Record<string, string> = {
    name, address: "5 Hosur Road, Electronic City", lat: "12.846", lng: "77.664", gender: "male", deposit: "10000",
    notice_days: "30", owner_phone: "9845012345", phone_public: "no", sharing: "2", rent: "8000", free_beds: "1",
    food: "Veg", rules: "", ...o,
  };
  return CSV_HEADER.split(",").map((k) => (/[",\n]/.test(v[k]) ? `"${v[k].replace(/"/g, '""')}"` : v[k])).join(",");
};
const csv = (...rows: string[]) => [CSV_HEADER, ...rows].join("\n");

beforeAll(async () => {
  vi.stubEnv("TOMTOM_KEY", ""); vi.stubEnv("ORS_KEY", "");
  await seed(await getDb());
});

test("parses quoted commas, quotes and newlines, a BOM and CRLF", () => {
  expect(parseCsv('\uFEFFa,"b,c","d ""e"""\r\n"f\ng",h\r\n\r\n')).toEqual([["a", "b,c", 'd "e"'], ["f\ng", "h"]]);
});

test("rows with the same name and address become one PG with its rooms", async () => {
  const { rows } = await previewImport(csv(row("Group PG"), row("group  pg", { sharing: "3", rent: "6500", address: "5 hosur road,  Electronic City" })));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ row: 2, name: "Group PG", status: "ready" });
  expect(rows[0].input!.rooms).toHaveLength(2);
});

test("a bad row is reported with its spreadsheet row number", async () => {
  const { rows } = await previewImport(csv(row("Fine PG"), row("Far PG", { lat: "14" })));
  expect(rows[1]).toMatchObject({ row: 3, name: "Far PG", status: "error" });
  expect(rows[1].message).toContain("Bengaluru");
});

test("a missing or reordered header is refused, naming the expected one", async () => {
  const r = await previewImport("name,lat,address\nX,12.8,Y");
  expect(r.rows).toEqual([]);
  expect(r.error).toContain(CSV_HEADER);
});

test("more than 100 PGs is refused", async () => {
  const many = Array.from({ length: 101 }, (_, i) => row(`Bulk PG ${i}`));
  expect((await previewImport(csv(...many))).error).toBe("That file has 101 PGs. Import at most 100 at a time.");
});

test("imported PGs are unverified, marked as imported, with their rooms", async () => {
  const result = await runImport(csv(row("Imported PG"), row("Imported PG", { sharing: "1", rent: "12000", phone_public: "yes" })));
  expect(result.imported).toBe(1);
  const db = await getDb();
  const [p] = await db.select().from(pg).where(eq(pg.name, "Imported PG"));
  expect(p).toMatchObject({ verifiedAt: null, source: "import", submittedBy: null, phonePublic: false });
  expect(await db.select().from(room).where(eq(room.pgId, p.id))).toHaveLength(2);
  expect(result.ids).toEqual([p.id]);
  expect(await db.select().from(commute).where(eq(commute.pgId, p.id))).toHaveLength(0); // worked out after the response
});

test("importing twice skips what's already listed", async () => {
  const text = csv(row("Twice PG"), row("Bad Twice PG", { owner_phone: "1" }));
  expect((await runImport(text)).imported).toBe(1);
  const { rows } = await previewImport(text);
  expect(rows[0]).toMatchObject({ status: "duplicate", message: "Already listed" });
  expect((await runImport(text)).imported).toBe(0);
});

test("a quote that is never closed is reported, not swallowed", async () => {
  const r = await previewImport(csv(row("Before PG"), 'After PG,"5 Road,12.8,77.6,male,1,30,9845012345,no,2,8000,1,,', row("Last PG")));
  expect(r.rows).toEqual([]);
  expect(r.error).toContain("quote");
});
