import { Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { CallForHelpWords } from "@tendline/i18n";
import { PhoneCall, Siren } from "../../icons";

// CRISIS-01: one tap to call during a crisis, on a crisis plan in the consultant
// app and in the family portal (page review F15, P05). The crisis line is the
// agency's own number from its settings, never a number in code; without one the
// card says so and keeps 911. Then the people to call, each with a call button,
// or plain words when there is no phone on record.

/** A number as the phone dials it: digits and a leading +. */
export const dial = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export interface HelpPerson {
  key: string;
  /** Null when nobody holds the role yet: the row shows the role and `missing`. */
  name: string | null;
  /** Who they are: "Guardian", "BCBA". */
  role: string;
  phone: string | null;
  /** What the row says when there is no name, such as "No BCBA on the team yet". */
  missing?: string;
}

/** note: a muted line under the heading (the portal's Help page says when to call which). className: on the card, such as h-full in an even row. */
export function CallForHelp({
  crisisLine,
  people,
  whoToCallTitle,
  note,
  className,
  t,
}: {
  crisisLine: string | null;
  people: HelpPerson[];
  whoToCallTitle?: string;
  note?: string;
  className?: string;
  t: CallForHelpWords;
}) {
  const heading = whoToCallTitle ?? t.whoToCall;
  return (
    <Card className={className}>
      <CardBody className="gap-3">
        <Heading level={2} size={6}>
          {t.callForHelp}
        </Heading>
        {note && <p className="text-sm text-secondary">{note}</p>}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {crisisLine ? (
            <a href={dial(crisisLine)} className="btn btn-primary btn-lg h-auto min-h-12 justify-start py-2 text-left whitespace-normal">
              <PhoneCall aria-hidden className="shrink-0" />
              <span className="flex flex-col">
                <span>{t.callCrisisLine}</span>
                <span className="text-sm font-normal whitespace-nowrap">{crisisLine}</span>
              </span>
            </a>
          ) : (
            <p className="text-sm text-secondary sm:col-span-2 lg:col-span-1">{t.noCrisisLine}</p>
          )}
          <a href="tel:911" className="btn btn-lg h-auto min-h-12 justify-start py-2">
            <Siren aria-hidden className="shrink-0 text-error" />
            {t.call911}
          </a>
        </div>
        {people.length > 0 && (
          <div className="flex flex-col gap-1">
            <Heading level={3} size={6} className="text-sm text-secondary">
              {heading}
            </Heading>
            <List className="-mx-1" aria-label={heading}>
              {people.map((p) => (
                <Person key={p.key} p={p} t={t} />
              ))}
            </List>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

/** One person to call: name and who they are, with a call button, or plain words when there is no phone or nobody. */
function Person({ p, t }: { p: HelpPerson; t: CallForHelpWords }) {
  return (
    <ListRow className="min-h-14 items-center gap-3 px-1 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{p.name ?? p.role}</span>
        <span className="text-sm text-secondary">{p.name ? (p.phone ? p.role : `${p.role} · ${t.noPhone}`) : (p.missing ?? "")}</span>
      </span>
      {p.name && p.phone && (
        <a href={dial(p.phone)} aria-label={t.call(p.name)} className="btn btn-ghost btn-square shrink-0">
          <PhoneCall aria-hidden />
        </a>
      )}
    </ListRow>
  );
}
