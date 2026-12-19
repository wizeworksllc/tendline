import Link from "next/link";
import { Badge, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { PlaceClients, WhyMine } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { clientName } from "@/lib/format";
import type { getWords } from "@/lib/lang";

type Words = Awaited<ReturnType<typeof getWords>>;

/** VISIT-18: why the place is on this person's list, in one line under the title. */
export function WhyHere({ place, words: { t } }: { place: WhyMine; words: Words }) {
  return <p className="max-w-prose text-sm text-secondary md:text-base">{place.assigned ? t.places.assignedText : t.places.throughText}</p>;
}

/** VISIT-18: the person's own individuals at a place, each opening their page. */
export function MineHere({ clients, today, words: { t, f } }: { clients: PlaceClients; today: string; words: Words }) {
  const w = t.places;
  return (
    <section aria-labelledby="mine-here" className="flex flex-col gap-3">
      <Heading level={2} size={5} id="mine-here">{w.mine}</Heading>
      <Card className="overflow-hidden">
        {clients.mine.length ? (
          <List aria-labelledby="mine-here">
            {clients.mine.map((c) => (
              <ListRow key={c.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link href={`/individuals/${c.id}`} className="row-link font-semibold text-base-content no-underline">{clientName(c)}</Link>
                  <span className="text-sm text-secondary">{[c.city, c.nextVisit ? w.next(f.dayTime(c.nextVisit, today)) : w.noNext].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
              </ListRow>
            ))}
          </List>
        ) : (
          <CardBody>
            <p className="text-sm text-secondary">{w.noMine}</p>
          </CardBody>
        )}
      </Card>
    </section>
  );
}

/** CLIENT-01, VISIT-18: everyone else at the place by initials only, with nothing to open. */
export function OthersHere({ clients, words: { t } }: { clients: PlaceClients; words: Words }) {
  const w = t.places;
  return (
    <section aria-labelledby="others-here" className="flex flex-col gap-3">
      <Heading level={2} size={5} id="others-here">{`${w.others} (${clients.othersTotal})`}</Heading>
      <Card>
        <CardBody className="gap-3">
          {clients.others.length ? (
            <>
              <p className="text-sm text-secondary">{w.othersText}</p>
              {/* Two people can share initials, so the key is the place in the list. */}
              <ul aria-labelledby="others-here" className="flex flex-wrap gap-2">
                {clients.others.map((x, i) => (
                  <li key={i}><Badge variant="soft" color="neutral">{x}</Badge></li>
                ))}
              </ul>
              {clients.othersTotal > clients.others.length && <p className="text-sm text-secondary">{w.othersMore(clients.others.length, clients.othersTotal)}</p>}
            </>
          ) : (
            <p className="text-sm text-secondary">{w.noOthers}</p>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

/** A person to call or write to, as links with room for a thumb on a phone. */
export function ContactLines({ phone, email, name, words: { t, f } }: { phone: string | null; email?: string | null; name: string; words: Words }) {
  if (!phone && !email) return <span className="text-sm text-secondary">{t.places.noContact}</span>;
  const link = "link link-primary inline-flex min-h-11 items-center break-all lg:min-h-0";
  return (
    <span className="flex flex-wrap gap-x-4">
      {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`${t.places.call(name)}, ${f.phone(phone)}`} className={link}>{f.phone(phone)}</a>}
      {email && <a href={`mailto:${email}`} aria-label={`${t.places.email(name)}, ${email}`} className={link}>{email}</a>}
    </span>
  );
}
