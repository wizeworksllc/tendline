import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { isDialablePhone, type Branding, type ClientCardSheet } from "@tendline/contracts";
import { QrImage } from "@tendline/ui/qr-image";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { IssueCardButton, PrintButton, ReplaceCardDialog } from "../../card-dialogs";
import { getCardSheet } from "../../data";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.card.pageTitle };
}

/** One side of a wallet card (85.6 × 54 mm), drawn at its real size on screen and on paper. */
function Side({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col gap-1.5">
      <div className="flex h-[54mm] w-[85.6mm] flex-col overflow-hidden rounded-[3mm] border border-base-300 bg-white p-[3.5mm] text-[2.9mm] leading-snug text-black shadow-sm print:shadow-none">
        {children}
      </div>
      <figcaption className="text-sm text-secondary print:hidden">{label}</figcaption>
    </figure>
  );
}

/**
 * TEN-03, WEB-08: the agency on the card, sized for paper: its logo; else its
 * icon with its wordmark or name; else its name.
 */
function CardAgency({ branding }: { branding: Branding }) {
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

/** CLIENT-04: the H.E.L.P. steps (or a plain card), the agency, and the crisis line. No name: the card is lost sometimes. */
async function Front({ sheet, branding, crisisLine }: { sheet: ClientCardSheet; branding: Branding; crisisLine: string | null }) {
  const w = (await getWords()).t.clients.card;
  return (
    <Side label={w.front}>
      <CardAgency branding={branding} />
      {sheet.help && sheet.help.steps.length ? (
        <>
          <span className="mt-[1.5mm] text-[3.2mm] font-bold">{w.helpTitle}</span>
          <ol className="mt-[0.5mm] list-inside list-decimal">
            {sheet.help.steps.map((s, i) => (
              <li key={i} className="truncate">{s}</li>
            ))}
          </ol>
        </>
      ) : (
        <span className="mt-[1.5mm]">{w.keepCard}</span>
      )}
      <span className="mt-auto flex flex-col">
        <span>{w.crisisLine}</span>
        <span className="text-[4.2mm] font-bold">{crisisLine ?? "—"}</span>
      </span>
    </Side>
  );
}

async function Back({ code, url }: { code: string; url: string }) {
  const w = (await getWords()).t.clients.card;
  return (
    <Side label={w.back}>
      <div className="flex h-full items-center gap-[3.5mm]">
        <QrImage value={url} label={w.qrLabel(code)} size={113} className="size-[30mm] shrink-0" />
        <div className="flex min-w-0 flex-col gap-[1.5mm]">
          <span className="font-semibold">{w.scanForHelp}</span>
          <span>{w.scanText}</span>
          <span className="font-mono text-[3.2mm] font-semibold">{code}</span>
        </div>
      </div>
    </Side>
  );
}

/** CLIENT-04, CLIENT-06, VISIT-02: print the client's card, replace it, and see the cards before it. */
export default async function ClientCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, terms, f } = await getWords();
  const w = t.clients.card;
  const [sheet, branding, can] = await Promise.all([getCardSheet(id), getBranding(), rights()]);
  if (!sheet || !branding) notFound();
  const card = sheet.card;
  const discharged = sheet.client.status === "discharged";
  // CLIENT-04: the card's number is the crisis line, or the office line when there is none. A placeholder such as
  // "(000) 000-0000" is not a number: with nothing anyone can dial, the card does not print.
  const crisisLine = [branding.crisisLineNumber, branding.supportPhone].find((n) => isDialablePhone(n)) ?? null;

  return (
    <section aria-labelledby="card-title" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-prose flex-col gap-1">
          <Heading id="card-title" level={2} size={4}>{w.pageTitle}</Heading>
          <p className="text-secondary">
            {card
              ? w.issued(card.shortCode, f.date(card.issuedOn))
              : discharged
                ? w.dischargedNoCard
                : w.noCard}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {card && can.clientEdit && <ReplaceCardDialog clientId={sheet.client.id} shortCode={card.shortCode} />}
          {card?.url && crisisLine && <PrintButton />}
          {!card && !discharged && can.clientEdit && <IssueCardButton clientId={sheet.client.id} />}
        </div>
      </div>

      {card && !card.url && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{w.noQrTitle}</AlertTitle>
            <AlertDescription>{w.noQrText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {card?.url && !crisisLine && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{w.noLineTitle}</AlertTitle>
            <AlertDescription>
              {w.noLineText}{" "}
              {can.settings && <Link href="/settings/general" className="link">{w.noLineLink}</Link>}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {card?.url && (
        <div data-print className="flex flex-wrap gap-6 print:gap-[6mm]">
          <Front sheet={sheet} branding={branding} crisisLine={crisisLine} />
          <Back code={card.shortCode} url={card.url} />
        </div>
      )}

      {card && (
        <p className="max-w-prose text-sm text-secondary">
          {sheet.help
            ? w.stepsFrom(sheet.help.planTitle)
            : w.noSteps}
        </p>
      )}

      {sheet.past.length > 0 && (
        <section aria-labelledby="past-cards" className="flex flex-col gap-3">
          <Heading id="past-cards" level={3} size={5}>{w.pastTitle}</Heading>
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
