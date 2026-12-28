import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { AlertPill } from "@tendline/ui/alerts";
import { AppAlerts } from "@/components/app-alerts";
import { LangProvider } from "@/components/lang";
import { StaffCrisisCall } from "@/components/crisis-call";
import { dial } from "@tendline/ui/call-for-help";
import { rights } from "@/lib/rights";
import { StaffSidebar } from "@/components/sidebar/staff-sidebar";
import { SupportBanner } from "@/components/support-banner";
import { OverPage, PageBehind } from "@/components/page-behind";
import { TimeZone } from "@/components/time-zone";
import { UnknownHost } from "@/components/unknown-host";
import { getBranding, getPaused, requestHost, returning, SIGN_IN_PATH } from "@/lib/api";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { BARE_HEADER } from "@/lib/bare";
import { staffLang, visitorLang } from "@/lib/lang";
import { staffWords } from "@tendline/i18n";
import { agencyIcons, agencyThemeColor, tenantCss } from "@tendline/ui/theme";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import { PausedAgency } from "@tendline/ui/paused-agency";
import { AppUpdatedDialog, UpdateReady } from "@tendline/ui/app-updated";
import "@tendline/ui/fonts";
import "./globals.css";
import { idleMinutesFrom } from "@tendline/contracts";
import { IdleSignOut } from "@tendline/ui/auth";
import { AppUploadToasts } from "@/components/upload-toasts";

const isLocal = process.env.NODE_ENV !== "production";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    title: branding
      ? { default: branding.displayName, template: `%s | ${branding.displayName}` }
      : staffWords(await visitorLang()).shared.unknownHost.pageTitle,
    icons: agencyIcons(branding),
  };
}

/** TEN-03: a phone's browser bar takes the agency's colour. */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: agencyThemeColor(await getBranding()) };
}

/** D-152: `panel` is a record to read beside the page, from `app/@panel`; `modal` is a form over it, from `app/@modal`. */
export default async function RootLayout({ children, panel, modal }: { children: React.ReactNode; panel: React.ReactNode; modal: React.ReactNode }) {
  const branding = await getBranding();
  // Sign-in pages have no sidebar even for someone signed in (PLAT-01).
  const bare = (await headers()).get(BARE_HEADER) === "1";
  const user = bare ? null : await currentUser();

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
    const lang = await visitorLang();
    return (
      <html lang={lang}>
        <body className="font-sans text-base-content antialiased">
          <UnknownHost host={host} local={isLocal} lang={lang} />
        </body>
      </html>
    );
  }

  // PLAT-01: a session that ended (deactivated, suspended, expired) still sends its cookie past the
  // proxy. With nobody signed in, a page that is not a sign-in page goes to sign-in.
  if (!bare && !user) redirect(await returning(SIGN_IN_PATH));

  // NAV-12: the person's language, or the agency's default before sign-in.
  // Rights only once someone is in: asked on the two-step page, they would send the person back to it without end.
  const [lang, can] = await Promise.all([staffLang(), user ? rights() : null]);
  return (
    <html lang={lang} data-theme="tenant">
      <head>
        <style dangerouslySetInnerHTML={{ __html: tenantCss(branding) }} />
      </head>
      <body className="font-sans text-base-content antialiased">
        <LangProvider lang={lang}>
        {/* Every page may call useToast (components.md: background work finishing). */}
        <AppAlerts person={user?.id ?? ""} lang={lang}>
        {/* REL-16: "A new version is ready" once a newer release is live. */}
        <UpdateReady />
        <Hud on={hudOn()} />
        <TimeZone />
        {user ? (
          // Around the sidebar too: it marks the page behind an open panel or modal.
          <PageBehind>
          <StaffCrisisCall lang={lang} number={branding.crisisLineNumber ? { text: branding.crisisLineNumber, href: dial(branding.crisisLineNumber) } : null} right={can?.crisisLog ? "log" : can?.see.crisisCalls ? "read" : "none"}>
          <div className="app-frame min-h-dvh lg:flex" data-nav="side">
            <StaffSidebar branding={branding} user={user} />
            {/* PLAT-01 automatic logoff. Support access leaves the agency and says so on the support page. */}
            {user.support ? (
              <IdleSignOut minutes={idleMinutesFrom(process.env)} lang={lang} stillHere="/api/still-here" leaveAt="/api/support-leave" leaveTo="/support" />
            ) : (
              <IdleSignOut minutes={idleMinutesFrom(process.env)} lang={lang} stillHere="/api/still-here" />
            )}
            {/* LMS-06: a video uploading in this tab, on every page; a stopped one after sign-in. */}
            {!user.support && <AppUploadToasts lang={lang} />}
            {/* pb-24 keeps the last row clear of the phone dock. */}
            <main className="app-canvas min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pt-7 lg:pb-12">
              {user.support && <SupportBanner support={user.support} />}
                {children}
                <OverPage>
                  {panel}
                  {modal}
                </OverPage>
                <AlertPill />
            </main>
          </div>
          </StaffCrisisCall>
          </PageBehind>
        ) : (
          // Signed out: the sign-in pages draw their own frame (PLAT-01).
          children
        )}
        </AppAlerts>
        </LangProvider>
        {/* REL-02 P07: "The app was updated" when a button on an old page fails after a release. */}
        <AppUpdatedDialog />
      </body>
    </html>
  );
}
