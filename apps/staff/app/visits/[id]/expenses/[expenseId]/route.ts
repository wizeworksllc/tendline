import { passOn } from "@/lib/pass-on";

type Params = { params: Promise<{ id: string; expenseId: string }> };
async function one(req: Request, { params }: Params) {
  const { id, expenseId } = await params;
  return passOn(req, `/visits/${encodeURIComponent(id)}/expenses/${encodeURIComponent(expenseId)}`);
}

/** EXP-03 (D-164): change an expense, or delete it with its receipt. */
export const PUT = one;
export const DELETE = one;
