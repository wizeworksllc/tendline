import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { EmptyState, ToastProvider } from "@wizeworks/silicaui-react";
import { FieldDock } from "@/components/field-dock";
import { FieldHeader } from "@/components/field-header";
import { TenantTile } from "@/components/tenant-tile";
import { OutboxSync } from "@/components/outbox-sync";
import { ServiceWorker } from "@/components/service-worker";
import { TimeZone } from "@/components/time-zone";
import { getBranding, requestHost } from "@/lib/api";
import { BARE_HEADER } from "@/lib/bare";
import { getWords } from "@/lib/lang";
import { LangProvider } from "@/components/lang";
import { fontsHref, tenantCss } from "@tendline/ui/theme";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    title: branding ? { default: branding.displayName, template: `%s | ${branding.displayName}` } : "Unknown address",
    icons: { icon: "/brand/favicon.svg", apple: "/brand/apple-touch-icon.png" },
    // VISIT-12: installs to the home screen and opens full screen, like an app.
    ...(branding ? { manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: branding.shortName ?? branding.displayName, statusBarStyle: "default" } } : {}),
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  // Sign-in and its pages: no dock, and no outbox sending before anyone is signed in.
  const bare = (await headers()).get(BARE_HEADER) === "1";
  const { lang, t } = await getWords();

  if (!branding) {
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
    <html lang={lang} data-theme="tenant">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={fontsHref(branding)} />
        <style dangerouslySetInnerHTML={{ __html: tenantCss(branding) }} />
      </head>
      <body className="font-sans text-base-content antialiased">
        <Hud on={hudOn()} />
        <LangProvider lang={lang}>
        <ToastProvider>
          {bare ? (
            children
          ) : (
            <>
              {/* A phone has the dock at the bottom; a tablet or laptop has the header, and screens use the full width. */}
              <div className="app-frame flex min-h-dvh flex-col" data-nav="top">
                <FieldHeader mark={<TenantTile branding={branding} />} agency={branding.displayName} />
                <div className="app-canvas flex flex-1 flex-col">{children}</div>
              </div>
              <FieldDock />
              <OutboxSync />
            </>
          )}
          <ServiceWorker />
          <TimeZone />
        </ToastProvider>
        </LangProvider>
      </body>
    </html>
  );
}
