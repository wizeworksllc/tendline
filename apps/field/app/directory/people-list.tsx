"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { DirectoryPerson } from "@tendline/contracts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { RowShown } from "@tendline/ui/list-rows";
import { Mail, PhoneCall } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";

type Row = DirectoryPerson & { shownPhone: string | null };
type Columns = Record<"name" | "region", SortColumn>;

/**
 * STAFF-07, D-131, D-159: the colleagues, a page at a time; words typed in the bar find one by name, title or email.
 * Each person shows their photo, or two initials. On a phone each person is a card with Call and Email links; from
 * 36rem of list it is a table, or cards three across with room. A row has two links of its own (call, write), so it
 * is not one link.
 * lit: the person Search opened; their row or card is lit and scrolled to.
 */
export function PeopleList({ people, columns, start, cards, clearHref, lit }: { people: Row[]; columns: Columns; start: string; cards: boolean; clearHref: string | null; lit: string | null }) {
  const { t } = useWords();
  const w = t.people.directory;
  useEffect(() => {
    if (lit) document.getElementById(`p-${lit}`)?.scrollIntoView({ block: "center" });
  }, [lit]);
  return (
    <ListRows
      rows={people.map((p) => ({ id: p.id, text: `${p.name} ${p.title} ${p.email}` }))}
      empty={
        <Card>
          <CardBody>
            <EmptyState size="sm" title={w.none} description={w.noneText} actions={clearHref ? <Link href={clearHref} className="btn btn-sm">{w.clear}</Link> : undefined} />
          </CardBody>
        </Card>
      }
    >
      {cards ? <PeopleCards people={people} lit={lit} /> : <PeopleTable people={people} columns={columns} start={start} lit={lit} />}
    </ListRows>
  );
}

/** A colleague's phone and email as links with room for a thumb on a phone. In a table row the icons show only once it stacks. */
function contactLinks(p: Row, notSet: string, stacked = false) {
  const icon = stacked ? "size-4 shrink-0" : "size-4 shrink-0 @xl:hidden";
  return {
    phone: p.phone ? (
      <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="link link-primary inline-flex items-center gap-1.5 max-sm:min-h-11">
        <PhoneCall aria-hidden className={icon} />
        {p.shownPhone}
      </a>
    ) : (
      <span className="text-secondary">{notSet}</span>
    ),
    email: (
      <a href={`mailto:${p.email}`} className="link link-primary inline-flex items-center gap-1.5 break-all max-sm:min-h-11">
        <Mail aria-hidden className={icon} />
        {p.email}
      </a>
    ),
  };
}

function PeopleTable({ people, columns, start, lit }: { people: Row[]; columns: Columns; start: string; lit: string | null }) {
  const { t } = useWords();
  const w = t.people.directory;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <SortHead column={columns.name} start={start} />
            <SortHead column={columns.region} start={start} />
            <th scope="col">{w.phone}</th>
            <th scope="col">{w.email}</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => {
            const { phone, email } = contactLinks(p, w.notSet);
            return (
              <RowShown key={p.id} id={p.id}>
                <tr id={`p-${p.id}`} className={p.id === lit ? "bg-primary/10" : undefined}>
                  <th scope="row" className="font-normal">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-secondary">{p.title}</span>
                      </span>
                    </span>
                  </th>
                  <td data-label={w.region}>{p.region ?? <span className="text-secondary">{w.notSet}</span>}</td>
                  <td className="whitespace-nowrap">{phone}</td>
                  <td className="@max-xl:ms-0">{email}</td>
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** D-131: the same facts as a row, one card each: the photo, the name and title, then region, phone and email. */
function PeopleCards({ people, lit }: { people: Row[]; lit: string | null }) {
  const { t } = useWords();
  const w = t.people.directory;
  return (
    <div className="@container">
      <ul aria-label={w.title} className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {people.map((p) => {
          const { phone, email } = contactLinks(p, w.notSet, true);
          return (
            <RowShown key={p.id} id={p.id}>
              <li className="flex">
                <Card id={`p-${p.id}`} className={`w-full ${p.id === lit ? "bg-primary/10" : ""}`}>
                  <CardBody className="gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false} className="flex-none" />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{p.name}</span>
                        <span className="truncate text-sm text-secondary">{p.title}</span>
                      </div>
                    </div>
                    <dl className="mt-auto flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-secondary">{w.region}</dt>
                        <dd className={p.region ? undefined : "text-secondary"}>{p.region ?? w.notSet}</dd>
                      </div>
                    </dl>
                    <div className="flex flex-col gap-1 text-sm">
                      {phone}
                      {email}
                    </div>
                  </CardBody>
                </Card>
              </li>
            </RowShown>
          );
        })}
      </ul>
    </div>
  );
}
