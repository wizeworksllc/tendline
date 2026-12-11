// PORTAL-02: a file staff shared with the family. The API checks the session
// and that the file is shared; this route only passes the bytes through, so the
// session cookie stays on the agency's portal address.
import type { NextRequest } from "next/server";
import { apiRaw } from "@/lib/api";
import { passThrough, UUID } from "@/lib/media";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const download = req.nextUrl.searchParams.get("download") === "1" ? "?download=1" : "";
  return passThrough(await apiRaw(`/portal/documents/${id}/file${download}`, { headers: { "content-type": "" } }), "/documents");
}
