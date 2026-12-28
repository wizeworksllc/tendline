import Link from "next/link";
import { Plus } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { addVisitHref, type AddVisitStart } from "@/lib/visits";

/** SCHED-06, VISIT-30, D-169: Add visit, on every page that knows part of the answer. It opens over the page. */
export async function AddVisitLink({ start = {}, className = "" }: { start?: AddVisitStart; className?: string }) {
  return (
    <Link href={addVisitHref(start)} scroll={false} className={`btn btn-primary whitespace-nowrap max-sm:min-h-11 ${className}`}>
      <Plus aria-hidden />
      {(await getWords()).t.book.title}
    </Link>
  );
}
