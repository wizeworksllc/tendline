import Link from "next/link";
import { EmptyState } from "@wizeworks/silicaui-react";
import { FileText } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";

/** An address with nothing behind it, or a record this person may not see: the same answer, so nothing leaks. */
export default async function NotFound() {
  const t = (await getWords()).t;
  return (
    <div className="grid flex-1 place-items-center px-5 py-16">
      <EmptyState
        icon={<FileText aria-hidden />}
        title={t.missing}
        description={t.missingText}
        actions={
          <Link href="/" className="btn btn-primary">
            {t.goToday}
          </Link>
        }
      />
    </div>
  );
}
