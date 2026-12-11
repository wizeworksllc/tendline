// PLAT-06: every record and file the agency holds, as one ZIP. The API builds it
// as it sends it and records the download in the audit log; this passes the
// stream on as it arrives and never keeps any of it.
import { api } from "@/lib/api";

export async function GET() {
  const res = await api("/settings/data-export");
  if (!res.ok) {
    const why = res.status === 403 ? "Only the agency's Owner can download all data." : "The download could not start. Go back and try again.";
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
