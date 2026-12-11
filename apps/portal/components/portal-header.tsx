"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Navbar, NavbarEnd, NavbarStart } from "@wizeworks/silicaui-react";
import { isCurrent, placesFor, type Place } from "@/lib/places";
import { LanguageLink } from "./top-bar";

/**
 * The header on a tablet or computer (768 px and up): the agency, the
 * portal's places, and the other language. A phone has the dock instead.
 */
export function PortalHeader({
  mark,
  agency,
  labels,
  label,
  training,
  language,
}: {
  mark: React.ReactNode;
  agency: string;
  labels: Record<Place, string>;
  label: string;
  training: boolean;
  language: { to: "en" | "es"; label: string };
}) {
  const path = usePathname();
  return (
    <Navbar className="sticky top-0 z-30 hidden min-h-16 gap-6 border-b border-base-300 bg-base-100 px-8 md:flex lg:px-10">
      <NavbarStart className="gap-6">
        <Link href="/" className="flex items-center gap-2.5 text-base-content no-underline">
          {mark}
          <span className="font-semibold whitespace-nowrap">{agency}</span>
        </Link>
        <nav aria-label={label}>
          <ul className="flex items-center gap-1">
            {placesFor(training).map(({ href, key, icon: Icon }) => {
              const current = isCurrent(href, path);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`btn btn-ghost gap-2 font-medium ${current ? "bg-primary/10 text-primary" : "text-base-content"}`}
                  >
                    <Icon aria-hidden className="size-4.5" />
                    {labels[key]}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </NavbarStart>
      <NavbarEnd>
        <Suspense fallback={<LanguageLink to={language.to} label={language.label} back={path} />}>
          <HereLanguage to={language.to} label={language.label} path={path} />
        </Suspense>
      </NavbarEnd>
    </Navbar>
  );
}

/** The language switch, coming back to this page with its query (a course keeps its lesson). */
function HereLanguage({ to, label, path }: { to: "en" | "es"; label: string; path: string }) {
  const query = useSearchParams().toString();
  return <LanguageLink to={to} label={label} back={query ? `${path}?${query}` : path} />;
}
