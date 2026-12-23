import Link from "next/link";
import { Badge, Card, CardBody } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { clientName } from "@/lib/format";
import type { ClientListRow } from "./client-list";

/**
 * VISIT-15, D-131: the same rows as the table, one card each (the Cards view). A card holds what a row holds,
 * in the same order: the initials, the name and "No plan", the place, then the next visit. D-64: the name's
 * link covers the card. Three across with room, two on a tablet, one on a phone.
 */
export function ClientCards({ clients }: { clients: ClientListRow[] }) {
  const { t } = useWords();
  const w = t.clients;
  return (
    <div className="@container">
      <ul aria-label={w.title} className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {clients.map((c) => {
          const place = c.facility ?? c.city;
          return (
            <li key={c.id} className="flex">
              <Card className="row-link-host w-full">
                <CardBody className="gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={clientName(c)} size="lg" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/individuals/${c.id}`} className="row-link min-w-0 truncate font-semibold">
                          {clientName(c)}
                        </Link>
                        {!c.plan && (
                          <Badge variant="soft" color="warning" className="shrink-0">
                            {w.noPlanBadge}
                          </Badge>
                        )}
                      </div>
                      {place && <div className="truncate text-sm text-secondary">{place}</div>}
                    </div>
                  </div>
                  <dl className="mt-auto flex justify-between gap-3 border-t border-base-300 pt-3 text-sm">
                    <dt className="text-secondary">{w.next}</dt>
                    <dd className={c.next ? "whitespace-nowrap" : "text-secondary"}>{c.next ?? w.noNext}</dd>
                  </dl>
                </CardBody>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
