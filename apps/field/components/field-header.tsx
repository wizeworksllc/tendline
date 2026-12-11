"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Navbar, NavbarStart } from "@wizeworks/silicaui-react";
import { isCurrent, PLACES } from "@/lib/places";
import { useWords } from "./lang";

/**
 * The header on a tablet or laptop (768 px and up): the agency and the
 * app's places, on every screen. A phone has the dock instead.
 */
export function FieldHeader({ mark, agency }: { mark: React.ReactNode; agency: string }) {
  const path = usePathname();
  const { t } = useWords();
  return (
    <Navbar className="sticky top-0 z-30 hidden min-h-16 gap-6 border-b border-base-300 bg-base-100 px-8 md:flex lg:px-10">
      <NavbarStart className="gap-6">
        <Link href="/" className="flex items-center gap-2.5 text-base-content no-underline">
          {mark}
          <span className="font-semibold whitespace-nowrap">{agency}</span>
        </Link>
        <nav aria-label={t.places.main}>
          <ul className="flex items-center gap-1">
            {PLACES.map(({ href, key, icon: Icon }) => {
        const label = t.places[key];
              const current = isCurrent(href, path);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`btn btn-ghost gap-2 font-medium ${current ? "bg-primary/10 text-primary" : "text-base-content"}`}
                  >
                    <Icon aria-hidden className="size-4.5" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </NavbarStart>
    </Navbar>
  );
}
