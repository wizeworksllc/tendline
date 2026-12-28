import Link from "next/link";
import { Plus } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { addVisitHref, type AddVisitStart } from "./schedule-link";

/** D-169: Add visit, the one button to book a visit or write down one that already happened. It opens over the page, which fills in what it knows. Only for those who schedule. */
export async function AddVisitLink({ start = {} }: { start?: AddVisitStart }) {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.schedule) return null;
  return (
    <Link href={addVisitHref(start)} scroll={false} className="btn btn-primary">
      <Plus aria-hidden className="max-[24rem]:hidden" />
      {t.visits.page.add}
    </Link>
  );
}
