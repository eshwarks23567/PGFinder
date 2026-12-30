import { requireAdmin } from "@/auth";
import { ImportForm } from "@/components/ImportForm";
import { CSV_HEADER, MAX_PGS } from "@/lib/importCsv";

const EXAMPLE = "Example PG,\"12 Neeladri Road, Electronic City\",12.8456,77.6603,male,10000,30,9845012345,no,2,8000,1,\"Breakfast and dinner, veg\",Gate closes at 11 pm";

export default async function ImportPage() {
  await requireAdmin();
  return (
    <>
      <h1>Import a spreadsheet</h1>
      <p>One row per room type. Rows with the same name and address are one PG. Everything imported waits for a check before it appears.</p>
      <p className="small muted">At most {MAX_PGS} PGs and 200 KB a file. Columns, in this order: <code className="wrap-any">{CSV_HEADER}</code></p>
      <p><a download="pg-import-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(`${CSV_HEADER}\n${EXAMPLE}\n`)}`}>Download the template</a></p>
      <ImportForm />
    </>
  );
}
