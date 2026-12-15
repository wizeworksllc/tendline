import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ToastProvider } from "@wizeworks/silicaui-react";
import { UpdateReady } from "@tendline/ui/app-updated";
import { brandColours } from "@tendline/ui/brand-colours";
import { JsonLd } from "@/components/json-ld";
import { SiteDock } from "@/components/site-dock";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { organization, website } from "@/lib/seo";
import { site } from "@/lib/site";
import "./globals.css";

/*
 * MKT-06: the faces are files in this app (assets/fonts, SIL OFL), so neither
 * a visitor's browser nor the image build asks Google for anything. Latin
 * only; a rarer letter falls back to the metric-matched system face.
 */
const dmSans = localFont({ src: "../assets/fonts/DMSans-Latin.woff2", weight: "100 1000", variable: "--font-dm-sans", display: "swap" });
const dmMono = localFont({
  src: [
    { path: "../assets/fonts/DMMono-Regular-Latin.woff2", weight: "400" },
    { path: "../assets/fonts/DMMono-Medium-Latin.woff2", weight: "500" },
  ],
  variable: "--font-dm-mono",
  display: "swap",
});

/*
 * MKT-03. No robots setting here: this page is built once for every
 * environment (REL-02), so whether to index is decided per request by
 * proxy.ts and robots.ts (MKT-05).
 */
export const metadata: Metadata = {
  metadataBase: new URL(site.origin),
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.summary,
  applicationName: site.name,
  publisher: site.publisher,
  creator: site.publisher,
  category: "Business software",
  formatDetection: { telephone: false, address: false, email: false },
  icons: {
    icon: [{ url: "/brand/favicon.svg", type: "image/svg+xml" }, { url: "/brand/favicon.ico", sizes: "any" }],
    apple: "/brand/apple-touch-icon.png",
  },
  alternates: { types: { "text/plain": [{ url: "/llms.txt", title: "Tendline for language models" }] } },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: brandColours.paper };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US" data-theme="tendline" className={`${dmSans.variable} ${dmMono.variable}`}>
      <body className="flex min-h-dvh flex-col bg-base-200 font-sans text-base-content antialiased">
        <JsonLd data={{ "@context": "https://schema.org", "@graph": [organization(), website()] }} />
        <a href="#content" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
        <SiteHeader />
        <main id="content" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <SiteFooter />
        {/* Room under the footer so the dock never covers it. */}
        <div aria-hidden data-theme="tendline-graphite" className="h-[calc(4rem+env(safe-area-inset-bottom))] bg-base-200 lg:hidden" />
        <SiteDock />
        {/* REL-16: "A new version is ready" once a newer release is live. This app has no other toasts. */}
        <ToastProvider>
          <UpdateReady />
        </ToastProvider>
      </body>
    </html>
  );
}
