// PLAT-01: the browser's sign-in calls go to this app's own address, and
// this route passes them to the API (see @tendline/ui/auth-forward).
import type { NextRequest } from "next/server";
import { forwardAuth } from "@tendline/ui/auth-forward";
import { API, requestHost } from "@/lib/api";

async function pass(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return forwardAuth(req, { api: API, host: await requestHost(), path: (await params).path });
}

export { pass as GET, pass as POST };
