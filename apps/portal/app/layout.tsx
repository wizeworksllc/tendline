import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { EmptyState, ToastProvider } from "@wizeworks/silicaui-react";
import { PortalDock } from "@/components/portal-dock";
import { PortalHeader } from "@/components/portal-header";
import { TimeZone } from "@/components/time-zone";
import { getBranding, requestHost } from "@/lib/api";
import { BARE_HEADER } from "@/lib/bare";
import { words } from "@/lib/lang";
import { currentPerson } from "@/lib/session";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { fontsHref, tenantCss } from "@tendline/ui/theme";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    title: branding ? { default: branding.displayName, template: `%s | ${branding.displayName}` } : "Unknown address",
    icons: { icon: "/brand/favicon.svg", apple: "/brand/apple-touch-icon.png" },
    // A private place: never in a search engine.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  // Sign-in: no dock.
  const bare = (await headers()).get(BARE_HEADER) === "1";

  if (!branding || branding.domainKind !== "portal") {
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
  const places = { home: t.home, documents: t.documents, training: t.training, help: t.help };

  return (
    <html lang={lang} data-theme="tenant">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={fontsHref(branding)} />
        <style dangerouslySetInnerHTML={{ __html: tenantCss(branding) }} />
      </head>
      <body className="font-sans text-base-content antialiased">
        <Hud on={hudOn()} />
        <ToastProvider>
          {bare ? (
            children
          ) : (
            <>
              {/* A phone has the dock at the bottom; a tablet or computer has the header, and pages use the full width. */}
              <div className="app-frame flex min-h-dvh flex-col" data-nav="top">
                <PortalHeader
                  mark={<AgencyMark branding={branding} size="sm" />}
                  agency={branding.displayName}
                  label={t.mainNav}
                  labels={places}
                  training={me?.training ?? false}
                  language={{ to: lang === "en" ? "es" : "en", label: t.otherLanguage }}
                />
                <div className="app-canvas flex flex-1 flex-col">{children}</div>
              </div>
              <PortalDock label={t.mainNav} labels={places} training={me?.training ?? false} />
            </>
          )}
          <TimeZone />
        </ToastProvider>
      </body>
    </html>
  );
}
