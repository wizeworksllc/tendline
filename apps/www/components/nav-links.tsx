"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Page } from "@/lib/pages";

/** The header's page links, the current one marked for screen readers and by weight. */
export function NavLinks({ pages }: { pages: Page[] }) {
  const path = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {pages.map((p) => {
        const current = path === p.path;
        return (
          <li key={p.path}>
            <Link
              href={p.path}
              aria-current={current ? "page" : undefined}
              className={`btn btn-ghost font-normal ${current ? "font-semibold text-primary" : ""}`}
            >
              {p.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
