import type { Metadata, Viewport } from "next";
import { EmptyState } from "@wizeworks/silicaui-react";
import { fontsHref, tenantCss } from "@tendline/ui/theme";
import { TimeZone } from "@/components/time-zone";
import { getBranding, getSite, requestHost } from "@/lib/api";
import { siteLang } from "@/lib/lang";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  // WEB-08: the agency's own icon on the browser tab, once it uploads one.
  const uploaded = branding ? (await getSite()).website.images.find((i) => i.slot === "icon") : undefined;
  const icon = uploaded?.src ?? branding?.mark ?? "/brand/favicon.svg";
  return {
    title: branding ? { default: branding.displayName, template: `%s | ${branding.displayName}` } : "Unknown address",
    // A phone's home screen takes a picture, not a drawing.
    icons: { icon, apple: uploaded && uploaded.contentType !== "image/svg+xml" ? uploaded.src : "/brand/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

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
      </body>
    </html>
  );
}
