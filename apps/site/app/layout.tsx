import type { Metadata, Viewport } from "next";
import { EmptyState, ToastProvider } from "@wizeworks/silicaui-react";
import { UpdateReady } from "@tendline/ui/app-updated";
import { agencyIcons, agencyThemeColor, fontsHref, tenantCss } from "@tendline/ui/theme";
import { TimeZone } from "@/components/time-zone";
import { getBranding, requestHost } from "@/lib/api";
import { siteLang } from "@/lib/lang";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();

  return {
    title: branding ? { default: branding.displayName, template: `%s | ${branding.displayName}` } : "Unknown address",
    icons: agencyIcons(branding),
  };
}

/** TEN-03: a phone's browser bar takes the agency's colour. */
export async function generateViewport(): Promise<Viewport> {
  return { width: "device-width", initialScale: 1, themeColor: agencyThemeColor(await getBranding()) };
}

/** WEB-01: each agency's public website, on its own address (TEN-02). */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();

  if (!branding) {
    const host = await requestHost();
    return (
      <html lang="en">
        <body className="font-sans text-base-content antialiased">
          <main className="grid min-h-dvh place-items-center bg-base-200 p-6">
            <EmptyState
              title="No agency uses this address"
              description={<><span className="font-mono">{host}</span> is not linked to an agency. Check the address.</>}
            />
          </main>
        </body>
      </html>
    );
  }

  const lang = await siteLang();
  return (
    <html lang={lang} data-theme="tenant">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={fontsHref(branding)} />
        <style dangerouslySetInnerHTML={{ __html: tenantCss(branding) }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-base-200 font-sans text-base-content antialiased">
        <Hud on={hudOn()} />
        <TimeZone />
        {children}
        {/* REL-16: "A new version is ready" once a newer release is live. This app has no other toasts. */}
        <ToastProvider>
          <UpdateReady />
        </ToastProvider>
      </body>
    </html>
  );
}
