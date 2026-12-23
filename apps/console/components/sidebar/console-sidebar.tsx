import { cookies } from "next/headers";
import type { BreakGlassPage, Operator, WalkthroughList } from "@tendline/contracts";
import { authWords, consoleWords, navText } from "@tendline/i18n";
import { initials } from "@tendline/ui";
import { apiRaw } from "@/lib/api";
import { HOME } from "@/lib/brand";
import { NAV } from "@/lib/nav";
import { openRequests } from "@/lib/requests";
import { SidebarClient, type SidebarData } from "./sidebar-client";

export const SIDEBAR_COOKIE = "tl_console_sidebar";

const LANG = "en";
const t = consoleWords;

/** A count for a badge, or 0. A failure shows no badge rather than breaking every page. */
async function countOf<T>(path: string, pick: (page: T) => number): Promise<number> {
  try {
    const res = await apiRaw(path);
    if (!res.ok) return 0;
    return pick((await res.json()) as T);
    // slop-ok: the badge is a hint; every page must still load when it can't be counted.
  } catch {
    return 0;
  }
}

/** The console's sidebar: Tendline's mark, its places, and the operator. */
export async function ConsoleSidebar({ operator }: { operator: Operator }) {
  const saved = (await cookies()).get(SIDEBAR_COOKIE)?.value;
  // Requests waiting for a second operator, and walkthroughs nobody has answered (MKT-07).
  const [count, unanswered] = await Promise.all([
    countOf<BreakGlassPage>("/platform/break-glass", (p) => openRequests(p).waiting),
    countOf<WalkthroughList>("/platform/walkthroughs", (p) => p.waiting),
  ]);
  const data: SidebarData = {
    tenant: { name: "Tendline console", initials: "TL", logoUrl: "/brand/tendline-symbol.svg", switchable: false, href: HOME },
    sections: [
      {
        id: "main",
        items: NAV.map((e) => ({
          id: e.id,
          label: t.nav[e.id],
          href: e.href,
          ...(e.id === "breakGlass" && count ? { count, countLabel: t.nav.breakGlassCount } : {}),
          ...(e.id === "walkthroughs" && unanswered ? { count: unanswered, countLabel: t.nav.walkthroughsCount } : {}),
        })),
      },
    ],
    user: { name: operator.name, role: operator.roles.map((r) => t.operatorRole[r]).join(", "), initials: initials(null, operator.name) },
    collapsed: saved === "1" ? true : saved === "0" ? false : null,
    labels: {
      nav: t.nav.main,
      collapse: navText("collapse", LANG),
      expand: navText("expand", LANG),
      search: navText("search", LANG),
      switchAgency: navText("switchAgency", LANG),
      settings: navText("settings", LANG),
      poweredBy: navText("poweredBy", LANG),
      close: navText("close", LANG),
      more: navText("more", LANG),
      signOut: authWords(LANG).signOut,
    },
  };
  return <SidebarClient data={data} />;
}
