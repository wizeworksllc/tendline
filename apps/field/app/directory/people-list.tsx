"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card, CardBody, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { DirectoryPerson } from "@tendline/contracts";
import { Mail, PhoneCall } from "@tendline/ui/icons";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { IndexList } from "@/components/index-parts";

type Row = DirectoryPerson & { shownPhone: string | null };
type Choice = { value: string; label: string; count: number };

/**
 * STAFF-07, D-131: find a colleague by name, title or email, and by region. Region is in the address; the
 * words typed stay in the page. Each person shows their photo, or two initials. On a phone each person is a
 * card with Call and Email links; from 36rem of list it is a table, or cards three across with room. A row
 * has two links of its own (call, write), so it is not one link. Search opens a person at their own row or
 * card (#p-<id>), which is lit.
 * regions: the Region choices with their counts; empty with one region or none.
 */
export function PeopleList({ people, regions, cards, clearHref, view }: { people: Row[]; regions: Choice[]; cards: boolean; clearHref: string | null; view: React.ReactNode }) {
  const { t } = useWords();
  const w = t.people.directory;
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return people.filter((p) => words.every((x) => `${p.name} ${p.title} ${p.email}`.toLowerCase().includes(x)));
  }, [people, q]);

  return (
    <IndexList cards={cards}
      toolbar={
        <IndexFilters path="/directory" title={w.filtersTitle} filters={regions.length ? [{ key: "region", label: w.region, place: "row", options: regions }] : []}>
          <SearchInput aria-label={w.search} placeholder={w.search} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
          {view}
        </IndexFilters>
      }
    >
      {shown.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              size="sm"
              title={w.none}
              description={w.noneText}
              actions={
                clearHref ? (
                  <Link href={clearHref} onClick={() => setQ("")} className="btn btn-sm">{w.clear}</Link>
                ) : (
                  <Button size="sm" onClick={() => setQ("")}>{w.clear}</Button>
                )
              }
            />
          </CardBody>
        </Card>
      ) : cards ? (
        <PeopleCards people={shown} />
      ) : (
        <PeopleTable people={shown} />
      )}
    </IndexList>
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

function PeopleTable({ people }: { people: Row[] }) {
  const { t } = useWords();
  const w = t.people.directory;
  return (
    <Card className="card-table @container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <th scope="col">{w.name}</th>
            <th scope="col">{w.region}</th>
            <th scope="col">{w.phone}</th>
            <th scope="col">{w.email}</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => {
            const { phone, email } = contactLinks(p, w.notSet);
            return (
              <tr key={p.id} id={`p-${p.id}`} className="scroll-mt-24 target:bg-primary/10">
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
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** D-131: the same facts as a row, one card each: the photo, the name and title, then region, phone and email. */
function PeopleCards({ people }: { people: Row[] }) {
  const { t } = useWords();
  const w = t.people.directory;
  return (
    <div className="@container">
      <ul aria-label={w.title} className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {people.map((p) => {
          const { phone, email } = contactLinks(p, w.notSet, true);
          return (
            <li key={p.id} className="flex">
              <Card id={`p-${p.id}`} className="w-full scroll-mt-24 target:bg-primary/10">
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
          );
        })}
      </ul>
    </div>
  );
}
