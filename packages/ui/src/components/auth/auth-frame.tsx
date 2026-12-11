import type { ReactNode } from "react";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { Branding } from "@tendline/contracts";
import { AgencyMark } from "../agency-mark/agency-mark";

/**
 * The frame every signed-out page shares (PLAT-01): the agency's mark and
 * name, one card, and the Tendline credit. Centred on wide screens, top-aligned
 * on phones so the keyboard never covers the first field. With an aside, a
 * computer shows two panels from 1024 px: the card, and the aside beside it
 * (the portal's "Need help right now?" with the crisis line, PORTAL-01).
 */
export function AuthFrame({
  branding,
  poweredBy,
  wide = false,
  below,
  aside,
  credit = true,
  children,
}: {
  branding: Branding;
  poweredBy: string;
  /** Two-step setup needs room for the QR code beside its instructions. */
  wide?: boolean;
  /** A line under the card, such as "Sign out". */
  below?: ReactNode;
  /** A panel beside the card from 1024 px. Under that it is not shown: say what matters in the card or below it. */
  aside?: ReactNode;
  /** The "Powered by Tendline" line. Off on Tendline's own console, where the mark is already Tendline's. */
  credit?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center bg-base-200 px-4 py-10 sm:justify-center sm:py-16">
      <div className={`flex w-full flex-col gap-6 ${wide ? "max-w-xl" : "max-w-sm"} ${aside ? "lg:max-w-[57.5rem]" : ""}`}>
        <div className="flex items-center justify-center gap-3">
          <AgencyMark branding={branding} />
          {!branding.logoLight && <span className="text-lg font-semibold">{branding.displayName}</span>}
        </div>
        {aside ? (
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-stretch">
            <Card>
              <CardBody className="gap-5 p-6 sm:p-8 lg:p-9">{children}</CardBody>
            </Card>
            <Card className="hidden bg-base-300/40 lg:flex">
              <CardBody className="gap-3.5 p-7">{aside}</CardBody>
            </Card>
          </div>
        ) : (
          <Card>
            <CardBody className="gap-5 p-6 sm:p-8">{children}</CardBody>
          </Card>
        )}
        {below && <div className="text-center text-sm">{below}</div>}
        {/* The credit always uses Tendline's own artwork (navigation.md §12). */}
        {credit && (
          <p className="flex items-center justify-center gap-1.5 text-xs text-secondary">
            {poweredBy}
            <img src="/brand/tendline-horizontal.svg" alt="Tendline" width={78} height={14} />
          </p>
        )}
      </div>
    </main>
  );
}
