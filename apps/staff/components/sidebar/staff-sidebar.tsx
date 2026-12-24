import { cookies } from "next/headers";
import { authWords, navText, terms, whatsNewWords } from "@tendline/i18n";
import type { Branding } from "@tendline/contracts";
import { getNavCounts, getPins, getPreferences, getSwitchedOn } from "@/lib/api";
import { at } from "@/lib/crisis";
import { initials } from "@tendline/ui";
import { navFor, SECTION_LABELS } from "@/lib/nav";
import { actionsFor } from "@/lib/palette-actions";
import { rights } from "@/lib/rights";
import type { SessionUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { settingsFor, youPagesFor } from "@/lib/settings-nav";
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
  const [counts, prefs, pins, switchedOn, can] = await Promise.all([
    getNavCounts(),
    devNoAuth ? null : getPreferences(),
    devNoAuth ? [] : getPins(),
    getSwitchedOn(),
    rights(),
  ]);
  // D-104: the agency's settings behind the gear, only for someone who may open one;
  // the pages about the person in the menu on their name, for everyone.
  const sw = words.shared.settingsNav;
  const agency = settingsFor(user.roles, switchedOn);
  const mine = youPagesFor(switchedOn).map((e) => ({ id: e.slug, label: sw.pages[e.slug].label, href: `/settings/${e.slug}` }));
  // REL-18: under the pages about the person, with the changes they have not read.
  const wn = whatsNewWords(lang);
  const news = counts.whatsNew ?? null;
  const whatsNew = { id: "whatsNew", label: wn.title, href: "/whats-new", divided: true, ...(news ? { count: news.count, countLabel: wn.countLabel } : {}) };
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
    user: { name: user.name, role, initials: initials(null, user.name), ...(agency.length ? { settingsHref: "/settings" } : {}), menu: [...mine, whatsNew] },
    news,
    lang,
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
      you: t("you"),
      poweredBy: t("poweredBy"),
      close: t("close"),
      more: t("more"),
      // Nobody to sign out while local dev has sign-in off.
      // Support leaves from the banner instead (TEN-10).
      ...(devNoAuth || user.support ? {} : { signOut: authWords(lang).signOut }),
    },
    palette: { placeholder: t("searchPlaceholder"), empty: t("searchEmpty"), places: t("goTo") },
    // D-147: what this person may do, found by its name and by other words for it.
    actions: {
      label: t("doThis"),
      items: actionsFor(can).map(({ id, href }) => {
        const a = words.shared.actions[id];
        return { id, label: a.label, href, description: a.text, keywords: [a.find] };
      }),
    },
    places: words.shared.places,
    // D-104: each settings page, found by its name, what it holds and a few more words.
    pages: {
      label: t("settings"),
      items: [
        ...agency.flatMap((g) =>
          g.entries.map((e) => ({ id: e.slug, label: sw.pages[e.slug].label, href: `/settings/${e.slug}`, description: sw.groups[g.id], keywords: [sw.pages[e.slug].summary, sw.find[e.slug] ?? ""] })),
        ),
        ...mine.map((m) => ({ ...m, description: words.shared.you.title, keywords: [sw.pages[m.id as keyof typeof sw.pages].summary] })),
        { id: whatsNew.id, label: wn.title, href: whatsNew.href, description: wn.lede, keywords: [] },
      ],
    },
  };
  return <SidebarClient data={data} />;
}
