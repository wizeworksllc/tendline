import Link from "next/link";
import { ChevronLeft } from "@tendline/ui/icons";

/** The top bar's way back, a 44 px target. `className` hides it at a width (`lg:hidden` where a breadcrumb takes over). */
export function BackLink({ href, label, className = "" }: { href: string; label: string; className?: string }) {
  return (
    <Link href={href} aria-label={label} className={`btn btn-ghost btn-square -ml-2 ${className}`}>
      <ChevronLeft aria-hidden />
    </Link>
  );
}
