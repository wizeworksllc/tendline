import Link from "next/link";
import { Settings2 } from "@tendline/ui/icons";

/** D-146: from a log or a note straight to the form behind it in Settings. Only for those who may change it. */
export function TemplateLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="link link-primary inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold sm:min-h-0">
      <Settings2 aria-hidden className="size-4" />
      {label}
    </Link>
  );
}
