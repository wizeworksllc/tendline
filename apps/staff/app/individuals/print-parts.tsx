import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import { AlertContent, AlertDescription, AlertTitle } from "@wizeworks/silicaui-react";
import { isDialablePhone, type Branding } from "@tendline/contracts";

/**
 * CLIENT-04: the number a printed page gives is the crisis line, or the office line when there is none. A
 * placeholder such as "(000) 000-0000" is not a number: with nothing anyone can dial, the page does not print.
 */
export const printedLine = (branding: Branding): string | null => [branding.crisisLineNumber, branding.supportPhone].find((n) => isDialablePhone(n)) ?? null;

/**
 * TEN-03, WEB-08: the agency on a printed page or card, sized for paper: its logo; else its
 * icon with its wordmark or name; else its name.
 */
export function PrintedAgency({ branding }: { branding: Branding }) {
  if (branding.logoLight) {
    return <img src={branding.logoLight} alt={branding.displayName} className="h-[6mm] w-auto max-w-[55mm] self-start object-contain object-left" />;
  }
  return (
    <span className="flex min-w-0 items-center gap-[1.5mm]">
      {branding.mark && <img src={branding.mark} alt="" className="size-[6mm] shrink-0 object-contain" />}
      {branding.wordmarkLight ? (
        <img src={branding.wordmarkLight} alt={branding.displayName} className="h-[4mm] w-auto max-w-[45mm] object-contain object-left" />
      ) : (
        <span className="truncate font-semibold">{branding.displayName}</span>
      )}
    </span>
  );
}

/** Why the page can't print yet, with the way to Settings for those who may change it. */
export function NoLineAlert({ title, text, link, canSet }: { title: string; text: string; link: string; canSet: boolean }) {
  return (
    <PageNote color="warning">
      <AlertContent>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          {text} {canSet && <Link href="/settings/general" className="link">{link}</Link>}
        </AlertDescription>
      </AlertContent>
    </PageNote>
  );
}
