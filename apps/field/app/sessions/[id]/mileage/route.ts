import { passOn } from "@/lib/pass-on";

/** EXP-02 (D-175): the miles claimed for the drive to a session; 0 takes them off. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return passOn(req, `/facility-sessions/${encodeURIComponent((await params).id)}/mileage`);
}
