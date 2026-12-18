import { cookies } from "next/headers";
import { authWords, navText, terms } from "@tendline/i18n";
import type { Branding } from "@tendline/contracts";
import { getNavCounts, getPins, getPreferences } from "@/lib/api";
import { at } from "@/lib/crisis";
import { initials } from "@tendline/ui";
import { navFor, SECTION_LABELS } from "@/lib/nav";
import type { SessionUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { roleList } from "@/lib/staff";
import { SidebarClient, type SidebarData } from "./sidebar-client";

export const SIDEBAR_COOKIE = "tl_sidebar";

const devNoAuth = process.env.NODE_ENV !== "production" && process.env.TENDLINE_DEV_NO_AUTH === "1";

/**
 * Reads what the sidebar shows for this user and agency, and the saved
 * collapsed choice, so the first paint has the right width (NAV-05).
 */
export async function StaffSidebar({ branding, user }: { branding: Branding; user: SessionUser }) {
  const saved = (await cookies()).get(SIDEBAR_COOKIE)?.value;
  const { lang, t: words } = await getWords();
  const k = terms(lang);
  const t = (key: Parameters<typeof navText>[0]) => navText(key, lang, branding.terminology);

  const entries = navFor(user.roles);
  // Sign-in off in local dev has no person to keep choices or pins for.
  const [counts, prefs, pins] = await Promise.all([
    getNavCounts(),
    devNoAuth ? null : getPreferences(),
    devNoAuth ? [] : getPins(),
  ]);
  // NAV-05: the cookie paints this device; the account's choice fills in on a device that has none yet.
  const stored = prefs?.sidebarCollapsed ?? null;
  const collapsed = saved === "1" ? true : saved === "0" ? false : stored;
  const sections = (["primary", "caseload", "operations"] as const).map((id) => {
    const labelKey = SECTION_LABELS[id];
    return {
      id,
      ...(labelKey ? { label: t(labelKey) } : {}),
      items: entries
        .filter((e) => e.section === id && (!e.onlyWithCount || (e.countKey && counts[e.countKey] !== undefined)))
        .map((e) => ({
          id: e.id,
          label: t(e.labelKey),
          ...(e.dockLabelKey ? { dockLabel: t(e.dockLabelKey) } : {}),
          href: e.href,
          ...(e.countLabelKey ? { countLabel: t(e.countLabelKey) } : {}),
          ...(e.countKey && counts[e.countKey] ? { count: counts[e.countKey] } : {}),
          // NAV-07: only during the person's own shift.
          ...(e.id === "crisis" && counts.onCallUntil ? { status: { text: `${t("onCallUntil")} ${at(counts.onCallUntil, lang)}`, tone: "success" as const } } : {}),
        })),
    };
  });

  // TEN-10: support shows its own title. Local dev with sign-in off says so after the role.
  const role = user.title ?? (devNoAuth ? `${roleList(user.roles, lang)} (${words.shared.signInOff})` : roleList(user.roles, lang));

  const data: SidebarData = {
    tenant: {
      name: branding.displayName,
      initials: initials(branding.shortName, branding.displayName),
      ...(branding.mark ? { logoUrl: branding.mark } : {}),
      switchable: false,
      href: "/today",
    },
    sections,
    user: { name: user.name, role, initials: initials(null, user.name), settingsHref: "/settings" },
    collapsed,
    syncCookie: saved === undefined && stored !== null,
    // NAV-08: initials and services only.
    pinned:
      prefs?.showPinned !== false && pins.length
        ? {
            label: t("pinned"),
            items: pins.map((p) => ({
              id: p.clientId,
              initials: p.initials,
              detail: p.services.map((s) => k.service[s]).join(", "),
              href: `/individuals/${p.clientId}`,
            })),
          }
        : null,
    labels: {
      nav: t("main"),
      collapse: t("collapse"),
      expand: t("expand"),
      search: t("search"),
      switchAgency: t("switchAgency"),
      settings: t("settings"),
      poweredBy: t("poweredBy"),
      close: t("close"),
      more: t("more"),
      // Nobody to sign out while local dev has sign-in off.
      // Support leaves from the banner instead (TEN-10).
      ...(devNoAuth || user.support ? {} : { signOut: authWords(lang).signOut }),
    },
    palette: { placeholder: t("searchPlaceholder"), empty: t("searchEmpty"), places: t("goTo") },
  };
  return <SidebarClient data={data} />;
}
