import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { Branding } from "@tendline/contracts";
import { QrImage } from "@tendline/ui/qr-image";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { IssueCardButton, PrintButton, ReplaceCardDialog } from "../../../card-dialogs";
import { getCardSheet } from "../../../data";
import { NoLineAlert, PrintedAgency, printedLine } from "../../../print-parts";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.visitCode.pageTitle };
}

/**
 * VISIT-02 (D-113): the page for the binder at the home: the QR code, its short code and the crisis line. No name.
 * The left side stays clear on paper for the binder's holes.
 */
async function BinderPage({ code, url, branding, line }: { code: string; url: string; branding: Branding; line: string }) {
  const w = (await getWords()).t.clients.visitCode;
  return (
    <div data-print className="w-full max-w-[150mm] print:pl-[20mm]">
      <Card className="bg-white text-black print:border-0 print:shadow-none">
        <CardBody className="gap-[6mm] p-[8mm] print:p-0">
        <PrintedAgency branding={branding} />
        <span className="text-2xl font-bold">{w.sheetTitle}</span>
        <div className="flex flex-col items-center gap-[3mm]">
          <QrImage value={url} label={w.qrLabel(code)} size={264} className="h-auto w-[70mm] max-w-full" />
          <span className="font-mono text-xl font-semibold">{code}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-lg font-semibold">{w.staffTitle}</span>
          <span>{w.staffText}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-lg font-semibold">{w.helpTitle}</span>
          <span>{w.helpText}</span>
          <span className="text-2xl font-bold">{line}</span>
        </div>
        </CardBody>
      </Card>
    </div>
  );
}

/** CLIENT-04, CLIENT-06, VISIT-02: print the client's visit code for the binder, replace it, and see the codes before it. */
export default async function VisitCodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, terms, f } = await getWords();
  const w = t.clients.visitCode;
  const [sheet, branding, can] = await Promise.all([getCardSheet(id), getBranding(), rights()]);
  if (!sheet || !branding) notFound();
  const code = sheet.card;
  const discharged = sheet.client.status === "discharged";
  const line = printedLine(branding);

  return (
    <section aria-labelledby="code-title" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-prose flex-col gap-1">
          <Heading id="code-title" level={2} size={4}>{w.pageTitle}</Heading>
          <p className="text-secondary">
            {code ? w.issued(code.shortCode, f.date(code.issuedOn)) : discharged ? w.dischargedNoCode : w.noCode}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {code && can.clientEdit && <ReplaceCardDialog clientId={sheet.client.id} shortCode={code.shortCode} />}
          {code?.url && line && <PrintButton label={w.print} />}
          {!code && !discharged && can.clientEdit && <IssueCardButton clientId={sheet.client.id} />}
        </div>
      </div>

      {code && !code.url && (
        <PageNote color="warning">
          <AlertContent>
            <AlertTitle>{w.noQrTitle}</AlertTitle>
            <AlertDescription>{w.noQrText}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}
      {code?.url && !line && <NoLineAlert title={w.noLineTitle} text={w.noLineText} link={w.noLineLink} canSet={can.settings} />}
      {code?.url && line && <BinderPage code={code.shortCode} url={code.url} branding={branding} line={line} />}

      {sheet.past.length > 0 && (
        <section aria-labelledby="past-codes" className="flex flex-col gap-3">
          <Heading id="past-codes" level={3} size={5}>{w.pastTitle}</Heading>
          <Card>
            <List>
              {sheet.past.map((p) => (
                <ListRow key={p.shortCode} className="flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <span className="font-mono font-semibold">{p.shortCode}</span>
                  <span className="text-sm text-secondary">
                    {w.past(terms.cardEndReason[p.reason], f.date(p.issuedOn), f.date(p.endedOn))}
                  </span>
                </ListRow>
              ))}
            </List>
          </Card>
        </section>
      )}
    </section>
  );
}
