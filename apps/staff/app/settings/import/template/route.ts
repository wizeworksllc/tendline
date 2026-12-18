// PLAT-13: the empty CSV for one kind of import: the column names in the
// template's order, nothing else. Made here from the contract; no data in it.
import { IMPORT_COLUMNS, IMPORT_KINDS } from "@tendline/contracts";

export function GET(req: Request) {
  const kind = IMPORT_KINDS.find((k) => k === new URL(req.url).searchParams.get("kind"));
  if (!kind) return new Response("Not found", { status: 404 });
  return new Response(`${IMPORT_COLUMNS[kind].join(",")}\r\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="tendline-import-${kind}.csv"`,
      "cache-control": "no-store",
    },
  });
}
