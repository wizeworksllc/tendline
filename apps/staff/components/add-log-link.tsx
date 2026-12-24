import Link from "next/link";
import { Plus } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { addLogHref, type AddLogStart } from "@/lib/service-logs";

/** VISIT-30 (D-146): Add service log, the same button on every page a log can start from. It opens over the page (D-148). Only for those who schedule. */
export async function AddLogLink({ start = {} }: { start?: AddLogStart }) {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.schedule) return null;
  return (
    <Link href={addLogHref(start)} scroll={false} className="btn btn-primary">
      <Plus aria-hidden className="max-[24rem]:hidden" />
      {t.serviceLogs.add}
    </Link>
  );
}
