import { passOn } from "@/lib/pass-on";

/** EXP-02 (D-164): the miles claimed for a visit; 0 takes them off. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return passOn(req, `/visits/${encodeURIComponent((await params).id)}/mileage`);
}
