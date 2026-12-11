// PLAT-03: the audit log as CSV, with the filters on screen. Client data is
// initials only, as on screen, and the API records the download as an export.
import type { NextRequest } from "next/server";
import { words } from "@/lib/words";
import { toCsv } from "@/lib/reports";
import { zoneLabel } from "@/lib/zone";
import { staffLang } from "@/lib/lang";
import { auditQuery, getAuditLog } from "../data";
import { actionText, what, who } from "../format";

export async function GET(request: NextRequest) {
  const query = auditQuery(Object.fromEntries(new URL(request.url).searchParams));
  const log = await getAuditLog({ ...query, export: "csv" });
  const rows = log.items.map((e) => [
    e.at.day,
    e.at.time,
    who(e),
    actionText(e),
    what(e).text,
    words.auditSource[e.source],
  ]);
  const zone = await zoneLabel(await staffLang());
  const csv = toCsv([[`Date (${zone})`, `Time (${zone})`, "Who", "Action", "What", "From"], ...rows]);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="audit-log-${log.today}.csv"`,
      "cache-control": "no-store",
    },
  });
}
