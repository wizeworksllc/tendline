import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { DirectoryPerson } from "@tendline/contracts";
import { Muted } from "@/components/definitions";
import { PersonAvatar } from "@/components/person-avatar";
import { RowMatch } from "@/components/row-search";
import { getWords } from "@/lib/lang";

/** What the directory's search reads: the name, the job title and the email, as the API's search did. */
export const searchText = (p: DirectoryPerson) => `${p.name} ${p.title} ${p.email}`;

/** A phone number as a link the phone dials: digits and a leading plus. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/**
 * STAFF-07, D-131: the directory's Cards view. A card holds what a row holds, in the same order: the photo or
 * initials, the name and job title, the region, then the work phone and email to tap. There is no record to
 * open from here, so the card itself is no link; the phone and email are. Three across with room, two on a
 * tablet, one on a phone.
 */
export async function DirectoryCards({ people }: { people: DirectoryPerson[] }) {
  const { t } = await getWords();
  const w = t.people.directory;
  return (
    <div className="@container">
      <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {people.map((p) => (
          <RowMatch key={p.id} text={searchText(p)}>
            <li className="flex">
              <Card className="w-full">
                <CardBody className="gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{p.name}</div>
                      <div className="truncate text-sm text-secondary">{p.title}</div>
                    </div>
                  </div>
                  <dl className="mt-auto flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{w.region}</dt>
                      <dd className="min-w-0 truncate">{p.region ?? <Muted>{w.notSet}</Muted>}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{w.phone}</dt>
                      <dd className="whitespace-nowrap">
                        {p.phone ? <a href={telHref(p.phone)} className="link link-primary">{p.phone}</a> : <Muted>{w.notSet}</Muted>}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{w.email}</dt>
                      <dd className="min-w-0 truncate">
                        <a href={`mailto:${p.email}`} className="link link-primary" title={p.email}>{p.email}</a>
                      </dd>
                    </div>
                  </dl>
                </CardBody>
              </Card>
            </li>
          </RowMatch>
        ))}
      </ul>
    </div>
  );
}
