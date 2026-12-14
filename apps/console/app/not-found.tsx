import Link from "next/link";
import { EmptyState } from "@wizeworks/silicaui-react";
import { FileText } from "@tendline/ui/icons";
import { consoleWords } from "@tendline/i18n";

/** An address with nothing behind it, or a record this person may not see: the same answer, so nothing leaks. */
export default function NotFound() {
  const t = consoleWords.missing;
  return (
    <div className="grid flex-1 place-items-center px-5 py-16">
      <EmptyState
        icon={<FileText aria-hidden />}
        title={t.title}
        description={t.text}
        actions={
          <Link href="/tenants" className="btn btn-primary">
            {t.home}
          </Link>
        }
      />
    </div>
  );
}
