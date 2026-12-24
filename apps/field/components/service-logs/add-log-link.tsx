import Link from "next/link";
import { Plus } from "@tendline/ui/icons";
import { addLogHref, type AddLogStart } from "@/lib/service-logs";

/** VISIT-30, D-148: Add service log, on every page that knows part of the answer. It opens over the page. */
export function AddLogLink({ start = {}, label, primary = true, className = "" }: { start?: AddLogStart; label: string; primary?: boolean; className?: string }) {
  return (
    <Link href={addLogHref(start)} scroll={false} className={`btn whitespace-nowrap max-sm:min-h-11 ${primary ? "btn-primary" : ""} ${className}`}>
      <Plus aria-hidden />
      {label}
    </Link>
  );
}
