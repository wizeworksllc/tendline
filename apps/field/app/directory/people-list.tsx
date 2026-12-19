"use client";

import { useId, useMemo, useState } from "react";
import { Avatar, Button, Card, CardBody, EmptyState, NativeSelect, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { DirectoryPerson } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { Mail, PhoneCall } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { useWords } from "@/components/lang";

type Row = DirectoryPerson & { shownPhone: string | null };

/**
 * STAFF-07: find a colleague by name, title, email or region. The words typed
 * stay in the page. On a phone each person is a card with Call and Email
 * links; from 36rem of list it is a table. Search opens a person at their own
 * row (#p-<id>), which is lit.
 */
export function PeopleList({ people, regions }: { people: Row[]; regions: string[] }) {
  const { t } = useWords();
  const w = t.people.directory;
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const regionId = useId();
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return people.filter((p) => (!region || p.region === region) && words.every((x) => `${p.name} ${p.title} ${p.email}`.toLowerCase().includes(x)));
  }, [people, q, region]);
  const none = <span className="text-secondary">{w.notSet}</span>;
  const clear = () => {
    setQ("");
    setRegion("");
  };

  return (
    <>
      <ListToolbar>
        <SearchInput aria-label={w.search} placeholder={w.search} value={q} onValueChange={setQ} className="w-full sm:w-72" />
        {regions.length > 1 && (
          <>
            <label htmlFor={regionId} className="sr-only">{w.region}</label>
            <NativeSelect id={regionId} value={region} onChange={(e) => setRegion(e.target.value)} className="w-full sm:w-auto">
              <option value="">{w.allRegions}</option>
              {regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </NativeSelect>
          </>
        )}
      </ListToolbar>
      <Card className="card-table @container">
        {shown.length === 0 ? (
          <CardBody>
            <EmptyState size="sm" title={w.none} description={w.noneText} actions={<Button size="sm" onClick={clear}>{w.clear}</Button>} />
          </CardBody>
        ) : (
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
              {shown.map((p) => (
                <tr key={p.id} id={`p-${p.id}`} className="scroll-mt-24 target:bg-primary/10">
                  <th scope="row" className="font-normal">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar size="sm" aria-hidden>{initials(null, p.name)}</Avatar>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-secondary">{p.title}</span>
                      </span>
                    </span>
                  </th>
                  <td data-label={w.region}>{p.region ?? none}</td>
                  <td className="whitespace-nowrap">
                    {p.phone ? (
                      <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="link link-primary inline-flex items-center gap-1.5 max-sm:min-h-11">
                        <PhoneCall aria-hidden className="size-4 @xl:hidden" />
                        {p.shownPhone}
                      </a>
                    ) : (
                      none
                    )}
                  </td>
                  <td className="@max-xl:ms-0">
                    <a href={`mailto:${p.email}`} className="link link-primary inline-flex items-center gap-1.5 break-all max-sm:min-h-11">
                      <Mail aria-hidden className="size-4 shrink-0 @xl:hidden" />
                      {p.email}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
