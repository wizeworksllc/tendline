// PLAT-06: every record and file the agency holds, as one ZIP. The API builds it
// as it sends it and records the download in the audit log; this passes the
// stream on as it arrives and never keeps any of it.
import { staffWords } from "@tendline/i18n";
import { api } from "@/lib/api";
import { staffLang } from "@/lib/lang";

export async function GET() {
  const res = await api("/settings/data-export");
  if (!res.ok) {
    const w = staffWords(await staffLang()).settings.dataExport;
    const why = res.status === 403 ? w.ownerOnly : w.failed;
    return new Response(why, { status: res.status === 403 ? 403 : 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return new Response(res.body, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": res.headers.get("content-disposition") ?? "attachment",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
