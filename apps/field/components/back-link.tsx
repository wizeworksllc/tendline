import Link from "next/link";
import { ChevronLeft } from "@tendline/ui/icons";

/** The top bar's way back, a 44 px target. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="btn btn-ghost btn-square -ml-2">
      <ChevronLeft aria-hidden />
    </Link>
  );
}
