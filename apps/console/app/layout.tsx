import type { Metadata } from "next";
import { headers } from "next/headers";
import { ConsoleSidebar } from "@/components/sidebar/console-sidebar";
import { TimeZone } from "@/components/time-zone";
import { currentOperator } from "@/lib/api";
import { BARE_HEADER } from "@/lib/bare";
import { TENDLINE } from "@/lib/brand";
import { fontsHref } from "@tendline/ui/theme";
import { consoleWords } from "@tendline/i18n";
import { hudOn } from "@tendline/adapter-hud";
import { Hud } from "@tendline/adapter-hud/hud";
import { ToastProvider } from "@wizeworks/silicaui-react";
import { AppUpdatedDialog, UpdateReady } from "@tendline/ui/app-updated";
import "./globals.css";
import { idleMinutesFrom } from "@tendline/contracts";
import { IdleSignOut } from "@tendline/ui/auth";
import { AppUploadToasts } from "@/components/upload-toasts";

export const metadata: Metadata = {
  title: { default: `Tendline ${consoleWords.product.toLowerCase()}`, template: `%s | Tendline console` },
  robots: { index: false },
  icons: { icon: "/brand/favicon.svg", apple: "/brand/apple-touch-icon.png" },
};

// D-32: Tendline's own theme only (tendline.css). No agency's tokens are ever painted here.
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const bare = (await headers()).get(BARE_HEADER) === "1";
  const operator = bare ? null : await currentOperator();
  return (
    <html lang="en" data-theme="tendline">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={fontsHref(TENDLINE)} />
      </head>
      <body className="font-sans text-base-content antialiased">
        <Hud on={hudOn()} />
        <TimeZone />
        {operator ? (
          <div className="app-frame min-h-dvh lg:flex" data-nav="side">
            <ConsoleSidebar operator={operator} />
            {/* PLAT-01 automatic logoff. */}
            <IdleSignOut minutes={idleMinutesFrom(process.env)} lang="en" stillHere="/api/still-here" />
            {/* pb-24 keeps the last row clear of the phone dock. */}
            <main className="app-canvas min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pt-7 lg:pb-12">{children}</main>
          </div>
        ) : (
          children
        )}
        {/* REL-02 P07: "The app was updated" when a button on an old page fails after a release. */}
        <AppUpdatedDialog />
        {/* REL-16: "A new version is ready" once a newer release is live. LMS-06: a video uploading in this tab, and a stopped one after sign-in. */}
        <ToastProvider>
          <UpdateReady />
          {operator && <AppUploadToasts lang="en" />}
        </ToastProvider>
      </body>
    </html>
  );
}
