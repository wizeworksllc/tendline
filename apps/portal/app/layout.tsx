import { createHash } from "node:crypto";
import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { EmptyState } from "@wizeworks/silicaui-react";
import { AlertPill } from "@tendline/ui/alerts";
import { AppAlerts } from "@/components/app-alerts";
import { LangProvider } from "@/components/lang";
import { PortalDock } from "@/components/portal-dock";
import { PortalSidebar, type PortalSidebarData } from "@/components/portal-sidebar";
import { TimeZone } from "@/components/time-zone";
import { getBranding, getPaused, requestHost } from "@/lib/api";
import { SIDEBAR_COOKIE, type PlaceCounts } from "@/lib/places";
import { telHref } from "@/lib/format";
import { BARE_HEADER } from "@/lib/bare";
import { words } from "@/lib/lang";
import { currentPerson } from "@/lib/session";
import { initials } from "@tendline/ui";
import { navText, type Lang, type PortalWords } from "@tendline/i18n";
import type { Branding, PortalMe } from "@tendline/contracts";
import { agencyIcons, agencyThemeColor, tenantCss } from "@tendline/ui/theme";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import { PausedAgency } from "@tendline/ui/paused-agency";
import { AppUpdatedDialog, UpdateReady } from "@tendline/ui/app-updated";
import "@tendline/ui/fonts";
import "./globals.css";
import { idleMinutesFrom } from "@tendline/contracts";
import { IdleSignOut } from "@tendline/ui/auth";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    title: branding ? { default: branding.displayName, template: `%s | ${branding.displayName}` } : "Unknown address",
    icons: agencyIcons(branding),
    // A private place: never in a search engine.
    robots: { index: false, follow: false },
  };
}

/** TEN-03: a phone's browser bar takes the agency's colour. */
export async function generateViewport(): Promise<Viewport> {
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: agencyThemeColor(await getBranding()) };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  // Sign-in: no dock.
  const bare = (await headers()).get(BARE_HEADER) === "1";

  if (!branding || branding.domainKind !== "portal") {
    const paused = await getPaused();
    if (paused) {
      const pausedLang = paused.defaultLanguage === "es" ? "es" : "en";
      return (
        <html lang={pausedLang}>
          <body className="font-sans text-base-content antialiased">
            <PausedAgency agency={paused.displayName} lang={pausedLang} />
          </body>
        </html>
      );
    }
    const host = await requestHost();
    return (
      <html lang="en">
        <body className="font-sans text-base-content antialiased">
          <main className="grid min-h-dvh place-items-center bg-base-200 p-6">
            <EmptyState
              title="No agency uses this address"
              description={
                <>
                  <span className="font-mono">{host}</span> is not an agency&apos;s family portal. Check the address in the email the
                  agency sent you.
                </>
              }
            />
          </main>
        </body>
      </html>
    );
  }

  const me = bare ? null : await currentPerson();
  const { lang, t } = await words(me);
  const places = { home: t.home, documents: t.documents, goals: t.goals, shifts: t.shifts, training: t.training, help: t.help };
  // GOAL-06: Goals is a family's place; someone with any facility row reads the portal as a facility (PORTAL-02).
  const access = { training: me?.training ?? false, houseManager: me?.houseManager ?? false, family: me ? !me.facility : false };
  // PORTAL-03: plans waiting for their signature, as a count on Documents in the sidebar and the dock.
  const counts: PlaceCounts = { documents: { count: me?.toSign ?? 0, label: t.toSignCount } };

  return (
    <html lang={lang} data-theme="tenant">
      <head>
        <style dangerouslySetInnerHTML={{ __html: tenantCss(branding) }} />
      </head>
      <body className="font-sans text-base-content antialiased">
        <Hud on={hudOn()} />
        <LangProvider lang={lang}>
        <AppAlerts person={me ? personKey(me.email) : ""} lang={lang}>
          {bare ? (
            children
          ) : (
            <>
              {/* Under 1024 px the dock is at the bottom; from 1024 px the sidebar is on the left and the page is a panel beside it. */}
              <div className="app-frame min-h-dvh lg:flex" data-nav="side">
                <PortalSidebar data={await sidebarData(branding, me, lang, t, places, access, counts)} />
                <div className="app-canvas app-compact flex min-h-dvh min-w-0 flex-1 flex-col lg:min-h-0">
                  {children}
                  <AlertPill />
                </div>
              </div>
              <PortalDock label={t.mainNav} labels={places} access={access} counts={counts} />
              {/* PLAT-01 automatic logoff. */}
              {me && <IdleSignOut minutes={idleMinutesFrom(process.env)} lang={lang} stillHere="/api/still-here" />}
            </>
          )}
          <TimeZone />
          {/* REL-16: "A new version is ready" once a newer release is live. */}
          <UpdateReady />
        </AppAlerts>
        </LangProvider>
        {/* REL-02 P07: "The app was updated" when a button on an old page fails after a release. */}
        <AppUpdatedDialog />
      </body>
    </html>
  );
}

/** Keeps what one person dismissed apart from the next on a shared computer, without their address in it. */
const personKey = (email: string) => createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 12);

/** The sidebar's words, the agency and the person, read on the server. */
async function sidebarData(branding: Branding, me: PortalMe | null, lang: Lang, t: PortalWords, places: PortalSidebarData["places"], access: PortalSidebarData["access"], counts: PlaceCounts): Promise<PortalSidebarData> {
  const saved = (await cookies()).get(SIDEBAR_COOKIE)?.value;
  const nav = (key: Parameters<typeof navText>[0]) => navText(key, lang, branding.terminology);
  return {
    tenant: {
      name: branding.displayName,
      initials: initials(branding.shortName, branding.displayName),
      ...(branding.mark ? { logoUrl: branding.mark } : {}),
      switchable: false,
      href: "/",
    },
    user: { name: me?.name ?? "", role: me?.facility ? t.roleFacility : t.roleFamily, initials: me ? initials(null, me.name) : "" },
    collapsed: saved === "1" ? true : saved === "0" ? false : null,
    // PORTAL-01: the crisis line above the person, on every page from 1024 px.
    ...(branding.crisisLineNumber
      ? { crisis: { title: t.crisisTitle, number: branding.crisisLineNumber, note: t.crisisWhen, href: telHref(branding.crisisLineNumber), label: `${t.crisisLine(branding.crisisLineNumber)} ${t.crisisWhen}` } }
      : {}),
    access,
    places,
    counts,
    labels: {
      nav: t.mainNav,
      collapse: nav("collapse"),
      expand: nav("expand"),
      search: nav("search"),
      switchAgency: nav("switchAgency"),
      settings: nav("settings"),
      poweredBy: t.poweredBy,
      close: nav("close"),
      more: nav("more"),
      ...(me ? { signOut: t.signOut } : {}),
    },
  };
}
