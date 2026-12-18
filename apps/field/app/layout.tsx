import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { EmptyState, ToastProvider } from "@wizeworks/silicaui-react";
import { FieldDock } from "@/components/field-dock";
import { unreadMessages } from "@/app/conversations/data";
import { FieldSidebar, type FieldSidebarData } from "@/components/field-sidebar";
import { SIDEBAR_COOKIE } from "@/lib/places";
import { OutboxSync } from "@/components/outbox-sync";
import { ServiceWorker } from "@/components/service-worker";
import { TimeZone } from "@/components/time-zone";
import { getBranding, getPaused, requestHost } from "@/lib/api";
import { BARE_HEADER } from "@/lib/bare";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { initials } from "@tendline/ui";
import { authWords, navText, terms } from "@tendline/i18n";
import type { Branding } from "@tendline/contracts";
import { LangProvider } from "@/components/lang";
import { agencyIcons, agencyThemeColor, fontsHref, tenantCss } from "@tendline/ui/theme";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import { PausedAgency } from "@tendline/ui/paused-agency";
import { AppUpdatedDialog, UpdateReady } from "@tendline/ui/app-updated";
import "./globals.css";
import { lockMinutesFrom } from "@tendline/contracts";
import { AppLock } from "@tendline/ui/auth";
import { lockScript } from "@tendline/ui/lock-script";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    title: branding ? { default: branding.displayName, template: `%s | ${branding.displayName}` } : "Unknown address",
    icons: agencyIcons(branding),
    // VISIT-12: installs to the home screen and opens full screen, like an app.
    ...(branding ? { manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: branding.shortName ?? branding.displayName, statusBarStyle: "default" } } : {}),
  };
}

/** TEN-03: a phone's browser bar takes the agency's colour. */
export async function generateViewport(): Promise<Viewport> {
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: agencyThemeColor(await getBranding()) };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  // Sign-in and its pages: no dock, and no outbox sending before anyone is signed in.
  const bare = (await headers()).get(BARE_HEADER) === "1";
  const { lang, t } = await getWords();
  // PLAT-01 app lock: only for someone signed in.
  const me = bare ? null : await currentUser();
  // MSG-03: unread team messages, on Chat in the dock and the sidebar.
  const unread = me && branding ? await unreadMessages() : 0;

  if (!branding) {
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
      <html lang={lang}>
        <body className="font-sans text-base-content antialiased">
          <main className="grid min-h-dvh place-items-center bg-base-200 p-6">
            <EmptyState
              title={t.noAgency}
              description={
                <>
                  <span className="font-mono">{host}</span> {t.noAgencyText}
                </>
              }
            />
          </main>
        </body>
      </html>
    );
  }

  return (
    // suppressHydrationWarning: the app lock's head script may set data-locked before React loads (PLAT-01).
    <html lang={lang} data-theme="tenant" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={fontsHref(branding)} />
        <style dangerouslySetInnerHTML={{ __html: tenantCss(branding) }} />
        {me && <script dangerouslySetInnerHTML={{ __html: lockScript(lockMinutesFrom(process.env)) }} />}
      </head>
      <body className="font-sans text-base-content antialiased">
        <Hud on={hudOn()} />
        <LangProvider lang={lang}>
        <ToastProvider>
          {bare ? (
            children
          ) : (
            <>
              {/* Under 1024 px the dock at the bottom; from 1024 px the sidebar, like every app people work in (navigation.md §1). */}
              <div className="app-frame min-h-dvh lg:flex" data-nav="side">
                <FieldSidebar data={await sidebarData(branding, lang, t, unread)} />
                <div className="app-canvas app-compact flex min-h-dvh min-w-0 flex-1 flex-col lg:min-h-0">{children}</div>
              </div>
              <FieldDock unread={unread} />
              <OutboxSync />
              {me && <AppLock branding={branding} minutes={lockMinutesFrom(process.env)} lang={lang} userId={me.id} name={me.name} />}
            </>
          )}
          <ServiceWorker />
          {/* REL-16: "A new version is ready" once a newer release is live. */}
          <UpdateReady keepsOutbox />
          <TimeZone />
        </ToastProvider>
        </LangProvider>
        {/* REL-02 P07: "The app was updated" when a button on an old page fails after a release. */}
        <AppUpdatedDialog keepsOutbox />
      </body>
    </html>
  );
}

/** The sidebar's words, agency and person, read on the server for the first paint. */
async function sidebarData(branding: Branding, lang: "en" | "es", t: Awaited<ReturnType<typeof getWords>>["t"], unread: number): Promise<FieldSidebarData> {
  const [me, saved] = await Promise.all([currentUser(), cookies().then((c) => c.get(SIDEBAR_COOKIE)?.value)]);
  const nav = (key: Parameters<typeof navText>[0]) => navText(key, lang, branding.terminology);
  const role = me?.roles.includes("consultant") ? "consultant" : me?.roles[0];
  return {
    tenant: {
      name: branding.displayName,
      initials: initials(branding.shortName, branding.displayName),
      ...(branding.mark ? { logoUrl: branding.mark } : {}),
      switchable: false,
      href: "/",
    },
    user: { name: me?.name ?? "", role: role ? terms(lang).staffRole[role] : "", initials: me ? initials(null, me.name) : "" },
    collapsed: saved === "1" ? true : saved === "0" ? false : null,
    places: { today: nav("today"), clients: nav("clients"), crisis: nav("crisis"), chat: t.places.chat, me: t.places.me },
    unread,
    unreadLabel: t.places.unreadWord,
    labels: {
      nav: t.places.main,
      collapse: nav("collapse"),
      expand: nav("expand"),
      search: nav("search"),
      switchAgency: nav("switchAgency"),
      settings: nav("settings"),
      poweredBy: nav("poweredBy"),
      close: nav("close"),
      more: nav("more"),
      ...(me ? { signOut: authWords(lang).signOut } : {}),
    },
  };
}
