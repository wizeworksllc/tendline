// NAV-15: the sidebar asks for its counts and status lines again as the person
// moves between pages. Counts and times only: no client is named.
import { currentUser } from "@/lib/session";
import { fieldLive } from "@/lib/live";

export async function GET(): Promise<Response> {
  if (!(await currentUser())) return new Response(null, { status: 401 });
  return Response.json(await fieldLive(), { headers: { "cache-control": "no-store" } });
}
