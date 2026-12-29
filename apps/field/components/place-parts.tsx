import { Badge, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { PlaceClients, WhyMine } from "@tendline/contracts";
import type { FactRow } from "@/components/facts";
import { NoRows } from "@/components/record-lists/record-lists";
import type { Words } from "@/components/today/next-card";

/** VISIT-18: why the place is on this person's list, one row in Details. */
export const whyRow = (place: WhyMine, { t }: Pick<Words, "t">): FactRow => [t.places.onList, place.assigned ? t.places.whys.assigned : t.places.whys.through];

/** A place's phone in Details, as a link to ring it. */
export const phoneRow = (phone: string | null, name: string, { t, f }: Pick<Words, "t" | "f">): FactRow => [
  t.places.phone,
  phone ? (
    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`${t.places.call(name)}, ${f.phone(phone)}`} className="link link-primary -my-2.5 inline-flex min-h-11 items-center whitespace-nowrap lg:my-0 lg:min-h-0">{f.phone(phone)}</a>
  ) : (
    <span className="text-secondary">{t.places.noContact}</span>
  ),
];

/** CLIENT-01, VISIT-18: everyone else at the place by initials only, with nothing to open. */
export function OthersHere({ clients, words: { t } }: { clients: PlaceClients; words: Words }) {
  const w = t.places;
  return (
    <section aria-labelledby="others-here" className="flex flex-col gap-3">
      <Heading level={2} size={5} id="others-here">{`${w.others} (${clients.othersTotal})`}</Heading>
      {clients.others.length ? (
        <Card>
          <CardBody className="gap-3">
            <p className="text-sm text-secondary">{w.othersText}</p>
            {/* Two people can share initials, so the key is the place in the list. */}
            <ul aria-labelledby="others-here" className="flex flex-wrap gap-2">
              {clients.others.map((x, i) => (
                <li key={i}><Badge variant="soft" color="neutral">{x}</Badge></li>
              ))}
            </ul>
            {clients.othersTotal > clients.others.length && <p className="text-sm text-secondary">{w.othersMore(clients.others.length, clients.othersTotal)}</p>}
          </CardBody>
        </Card>
      ) : (
        <NoRows title={w.noOthers} />
      )}
    </section>
  );
}
