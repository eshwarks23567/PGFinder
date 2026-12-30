import { getDb } from "@/db";
import { pg } from "@/db/schema";
import { pgInput, savePg, type PgInput } from "./admin";

export const CSV_HEADER = "name,address,lat,lng,gender,deposit,notice_days,owner_phone,phone_public,sharing,rent,free_beds,food,rules";
export const MAX_PGS = 100;

export type ImportRow = { row: number; name: string; status: "ready" | "error" | "duplicate"; message?: string; input?: PgInput };

/** RFC 4180-style: quoted fields may hold commas, doubled quotes and newlines. Drops a BOM and blank lines. */
export function parseCsv(text: string): string[][] {
  // A quote left open would swallow the rest of the file into one cell; refuse it instead (previewImport reports it).
  const out: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  const endRow = () => { row.push(field); if (row.some((f) => f.trim())) out.push(row); row = []; field = ""; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; endRow(); }
    else field += c;
  }
  if (quoted) throw new Error('A quote (") is never closed, so the rows after it can\'t be read. Check for a stray quote mark.');
  if (field || row.length) endRow();
  return out;
}

const key = (name: string, address: string) => `${name}|${address}`.toLowerCase().replace(/\s+/g, " ").trim();
// zod paths back to the spreadsheet's own column names, so an error points at a column the admin can see.
const COLUMN: Record<string, string> = { noticeDays: "notice_days", ownerPhone: "owner_phone", phonePublic: "phone_public", rooms: "sharing, rent or free_beds" };

/** Groups rows into PGs (same name and address) and checks each; nothing is saved. Row numbers are spreadsheet rows (header is 1). */
export async function previewImport(text: string): Promise<{ rows: ImportRow[]; error?: string }> {
  let parsed: string[][];
  try { parsed = parseCsv(text); } catch (e) { return { rows: [], error: (e as Error).message }; }
  const [head, ...records] = parsed;
  if (!head || head.map((h) => h.trim().toLowerCase()).join(",") !== CSV_HEADER) {
    return { rows: [], error: `The first row must be exactly: ${CSV_HEADER}` };
  }
  const cols = CSV_HEADER.split(",");
  const groups = new Map<string, { row: number; cells: Record<string, string>[] }>();
  records.forEach((r, i) => {
    const cells = Object.fromEntries(cols.map((c, j) => [c, (r[j] ?? "").trim()]));
    const k = key(cells.name, cells.address);
    const g = groups.get(k);
    if (g) g.cells.push(cells); else groups.set(k, { row: i + 2, cells: [cells] });
  });
  if (groups.size > MAX_PGS) return { rows: [], error: `That file has ${groups.size} PGs. Import at most ${MAX_PGS} at a time.` };

  const db = await getDb();
  const existing = new Set((await db.select({ name: pg.name, address: pg.address }).from(pg)).map((p) => key(p.name, p.address)));
  const rows = [...groups.entries()].map(([k, { row, cells }]): ImportRow => {
    const first = cells[0];
    if (existing.has(k)) return { row, name: first.name, status: "duplicate", message: "Already listed" };
    const parsed = pgInput.safeParse({
      name: first.name, address: first.address, lat: first.lat, lng: first.lng, gender: first.gender.toLowerCase(),
      deposit: first.deposit, noticeDays: first.notice_days, rules: first.rules, food: first.food, ownerPhone: first.owner_phone,
      phonePublic: ["yes", "true", "1"].includes(first.phone_public.toLowerCase()),
      onlineRating: "", onlineCount: "", onlineSummary: "",
      rooms: cells.map((c) => ({ sharing: c.sharing, rent: c.rent, vacancies: c.free_beds || "0" })),
    });
    if (!parsed.success) {
      const i = parsed.error.issues[0];
      const col = String(i.path[0] ?? "");
      return { row, name: first.name, status: "error", message: `${COLUMN[col] ?? col}: ${i.message}` };
    }
    return { row, name: first.name, status: "ready", input: parsed.data };
  });
  return { rows };
}

/** Saves the ready PGs from a fresh preview, unverified and marked as imported. Their commutes are the caller's to start. */
export async function runImport(text: string): Promise<{ imported: number; ids: number[] }> {
  const { rows } = await previewImport(text);
  const ids: number[] = [];
  for (const r of rows) if (r.status === "ready") ids.push(await savePg(null, r.input!, { source: "import" }));
  return { imported: ids.length, ids };
}
