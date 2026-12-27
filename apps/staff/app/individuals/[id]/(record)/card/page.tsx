import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Heading } from "@wizeworks/silicaui-react";
import type { Branding } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { PrintButton } from "../../../card-dialogs";
import { getCardSheet } from "../../../data";
import { NoLineAlert, PrintedAgency, printedLine } from "../../../print-parts";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.helpCard.pageTitle };
}

/**
 * CLIENT-04 (D-113): a wallet card (85.6 × 54 mm) at its real size, for police and emergency crews: the agency, the
 * H.E.L.P. steps and the crisis line. No name and no QR code. In English whatever the reader's language: the plan's
 * steps are, and so are the crews it is for.
 */
function HelpCard({ steps, branding, line }: { steps: string[]; branding: Branding; line: string }) {
  const w = staffWords("en").clients.helpCard;
  return (
    <div lang="en" className="flex h-[54mm] w-[85.6mm] max-w-full flex-col overflow-hidden rounded-[3mm] border border-base-300 bg-white p-[3mm] text-[2.8mm] leading-snug text-black">
      <PrintedAgency branding={branding} />
      <span className="mt-[1mm] text-[3.2mm] font-bold leading-tight">{w.helpTitle}</span>
      <span>{w.forWhom}</span>
      <ol className="mt-[0.5mm] list-inside list-decimal">
        {steps.map((s, i) => (
          <li key={i} className="truncate">{s}</li>
        ))}
      </ol>
      <span className="mt-auto flex items-baseline justify-between gap-[2mm]">
        <span>{w.crisisLine}</span>
        <span className="whitespace-nowrap text-[4mm] font-bold leading-tight">{line}</span>
      </span>
    </div>
  );
}

/** CLIENT-04: print the H.E.L.P. card from the client's final plan. */
export default async function HelpCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getWords();
  const w = t.clients.helpCard;
  const [sheet, branding, can] = await Promise.all([getCardSheet(id), getBranding(), rights()]);
  if (!sheet || !branding) notFound();
  const discharged = sheet.client.status === "discharged";
  const line = printedLine(branding);
  const help = !discharged && sheet.help?.steps.length ? sheet.help : null;

  return (
    <section aria-labelledby="card-title" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-prose flex-col gap-1">
          <Heading id="card-title" level={2} size={4}>{w.pageTitle}</Heading>
          <p className="text-secondary">{discharged ? w.discharged : w.about}</p>
        </div>
        {help && line && <PrintButton label={w.print} />}
      </div>

      {!help && !discharged && (
        <PageNote color="info">
          <AlertContent>
            <AlertTitle>{w.noStepsTitle}</AlertTitle>
            <AlertDescription>{w.noStepsText}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}
      {help && !line && <NoLineAlert title={w.noLineTitle} text={w.noLineText} link={w.noLineLink} canSet={can.settings} />}
      {help && line && (
        <div data-print>
          <HelpCard steps={help.steps} branding={branding} line={line} />
        </div>
      )}
      {help && <p className="max-w-prose text-sm text-secondary">{w.printsAt} {w.stepsFrom(help.planTitle)}</p>}
    </section>
  );
}
