// PLAT-03: the audit log as CSV, with the filters on screen. Client data is
// initials only, as on screen, and the API records the download as an export.
import type { NextRequest } from "next/server";
import { staffWords, terms } from "@tendline/i18n";
import { toCsv } from "@/lib/reports";
import { zoneLabel } from "@/lib/zone";
import { staffLang } from "@/lib/lang";
import { auditQuery, getAuditLog } from "../data";
import { actionText, what, who } from "../format";

export async function GET(request: NextRequest) {
  const query = auditQuery(Object.fromEntries(new URL(request.url).searchParams));
  const [log, lang] = await Promise.all([getAuditLog({ ...query, export: "csv" }), staffLang()]);
  const t = staffWords(lang).settings;
  const rows = log.items.map((e) => [
    e.at.day,
    e.at.time,
    who(e, lang),
    actionText(e, lang),
    what(e, lang).text,
    terms(lang).auditSource[e.source],
  ]);
  const zone = await zoneLabel(lang);
  const csv = toCsv([[t.audit.csvDate(zone), t.audit.csvTime(zone), t.who, t.audit.action, t.audit.what, t.audit.from], ...rows]);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="audit-log-${log.today}.csv"`,
      "cache-control": "no-store",
    },
  });
}
