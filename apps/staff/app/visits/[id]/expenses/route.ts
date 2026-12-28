import { passOn } from "@/lib/pass-on";

/** EXP-03: add an expense to a visit. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return passOn(req, `/visits/${encodeURIComponent((await params).id)}/expenses`);
}
