import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { Branding, ClientCardSheet } from "@tendline/contracts";
import { QrImage } from "@tendline/ui/qr-image";
import { getBranding } from "@/lib/api";
import { formatDay } from "@/lib/format";
import { rights } from "@/lib/rights";
import { words } from "@/lib/words";
import { IssueCardButton, PrintButton, ReplaceCardDialog } from "../../card-dialogs";
import { getCardSheet } from "../../data";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export const metadata: Metadata = { title: "Client card" };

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

/** CLIENT-04: the H.E.L.P. steps (or a plain card), the agency, and the crisis line. No name: the card is lost sometimes. */
function Front({ sheet, branding }: { sheet: ClientCardSheet; branding: Branding }) {
  return (
    <Side label="Front">
      <span className="font-semibold">{branding.displayName}</span>
      {sheet.help && sheet.help.steps.length ? (
        <>
          <span className="mt-[1.5mm] text-[3.2mm] font-bold">H.E.L.P. in a crisis</span>
          <ol className="mt-[0.5mm] list-inside list-decimal">
            {sheet.help.steps.map((s, i) => (
              <li key={i} className="truncate">{s}</li>
            ))}
          </ol>
        </>
      ) : (
        <span className="mt-[1.5mm]">Keep this card with you. Staff scan it at each visit.</span>
      )}
      <span className="mt-auto flex flex-col">
        <span>Crisis line, any time</span>
        <span className="text-[4.2mm] font-bold">{branding.crisisLineNumber ?? branding.supportPhone ?? ""}</span>
      </span>
    </Side>
  );
}

function Back({ code, url }: { code: string; url: string }) {
  return (
    <Side label="Back">
      <div className="flex h-full items-center gap-[3.5mm]">
        <QrImage value={url} label={`QR code for card ${code}`} size={113} className="size-[30mm] shrink-0" />
        <div className="flex min-w-0 flex-col gap-[1.5mm]">
          <span className="font-semibold">Scan for help, any time</span>
          <span>A phone camera opens the crisis line. It shows nothing about the person who carries this card.</span>
          <span className="font-mono text-[3.2mm] font-semibold">{code}</span>
        </div>
      </div>
    </Side>
  );
}

/** CLIENT-04, CLIENT-06, VISIT-02: print the client's card, replace it, and see the cards before it. */
export default async function ClientCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [sheet, branding, can] = await Promise.all([getCardSheet(id), getBranding(), rights()]);
  if (!sheet || !branding) notFound();
  const card = sheet.card;
  const discharged = sheet.client.status === "discharged";

  return (
    <section aria-labelledby="card-title" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-prose flex-col gap-1">
          <Heading id="card-title" level={2} size={4}>Client card</Heading>
          <p className="text-secondary">
            {card
              ? `Card ${card.shortCode}, issued ${formatDay(card.issuedOn)}. Both sides print next to each other at real size: cut them out and laminate them back to back.`
              : discharged
                ? "A discharged client has no card. Making the client active again issues a new one."
                : "This client has no working card. Consultants check in by hand until they have one."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {card && can.clientEdit && <ReplaceCardDialog clientId={sheet.client.id} shortCode={card.shortCode} />}
          {card?.url && <PrintButton />}
          {!card && !discharged && can.clientEdit && <IssueCardButton clientId={sheet.client.id} />}
        </div>
      </div>

      {card && !card.url && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>No QR code to print yet</AlertTitle>
            <AlertDescription>The QR code opens the agency&apos;s website. Ask Tendline support to add the website address, then print the card.</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {card?.url && (
        <div data-print className="flex flex-wrap gap-6 print:gap-[6mm]">
          <Front sheet={sheet} branding={branding} />
          <Back code={card.shortCode} url={card.url} />
        </div>
      )}

      {card && (
        <p className="max-w-prose text-sm text-secondary">
          {sheet.help
            ? `The steps come from the ${sheet.help.planTitle}, final version. A new final version changes what prints; the QR code stays the same.`
            : "No final plan puts steps on this card, so the front shows the crisis line only."}
        </p>
      )}

      {sheet.past.length > 0 && (
        <section aria-labelledby="past-cards" className="flex flex-col gap-3">
          <Heading id="past-cards" level={3} size={5}>Cards that no longer work</Heading>
          <Card>
            <List>
              {sheet.past.map((p) => (
                <ListRow key={p.shortCode} className="flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <span className="font-mono font-semibold">{p.shortCode}</span>
                  <span className="text-sm text-secondary">
                    {words.cardEndReason[p.reason]} · issued {formatDay(p.issuedOn)}, ended {formatDay(p.endedOn)}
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
