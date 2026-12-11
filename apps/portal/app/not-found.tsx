import Link from "next/link";
import { EmptyState } from "@wizeworks/silicaui-react";
import { FileText } from "@tendline/ui/icons";
import { words } from "@/lib/lang";

/** A plan or file the person cannot see, or that does not exist: the same answer, so nothing leaks. */
export default async function NotFound() {
  const { t } = await words();
  return (
    <main className="grid flex-1 place-items-center px-5 py-16">
      <EmptyState
        icon={<FileText aria-hidden />}
        title={t.notFoundTitle}
        description={t.notFoundBody}
        actions={
          <Link href="/" className="btn btn-primary">
            {t.goHome}
          </Link>
        }
      />
    </main>
  );
}
