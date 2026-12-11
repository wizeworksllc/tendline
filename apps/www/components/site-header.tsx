import Link from "next/link";
import { Navbar, NavbarEnd, NavbarStart } from "@wizeworks/silicaui-react";
import { contact, navPages } from "@/lib/pages";
import { Width } from "@/components/band";
import { NavLinks } from "@/components/nav-links";

/**
 * MKT-01: the logo, the pages (from 1024 px) and the one primary button.
 * There is no sign-in here: each agency signs in at its own address (TEN-02). Under 1024 px the pages move to the dock at the bottom of the screen.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-base-300 bg-base-200">
      <Width>
        <Navbar className="min-h-16 gap-4 bg-transparent px-0">
          <NavbarStart className="w-auto">
            <Link href="/" className="flex min-w-0 shrink items-center">
              {/* The logo is the site's name: plain <img> so it never waits on the image optimizer. */}
              <img src="/brand/tendline-horizontal.svg" alt="Tendline home" width={132} height={28} className="h-6 w-auto sm:h-7" />
            </Link>
          </NavbarStart>
          <nav aria-label="Site" className="hidden flex-1 justify-center lg:flex">
            <NavLinks pages={navPages.filter((p) => p.path !== "/")} />
          </nav>
          <NavbarEnd className="ml-auto w-auto gap-2">
            <Link href={contact.path} className="btn btn-primary max-sm:btn-sm">Book a walkthrough</Link>
          </NavbarEnd>
        </Navbar>
      </Width>
    </header>
  );
}
