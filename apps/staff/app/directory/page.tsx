import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { DIRECTORY_QUERY, type Directory } from "@tendline/contracts";
import { Contact } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { Muted } from "@/components/definitions";
import { PersonAvatar } from "@/components/person-avatar";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { DirectoryFilters } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.people.directory.title };
}

/** STAFF-07: every active colleague, with their work phone and email. No address, pay or credentials. */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const query = new URLSearchParams(DIRECTORY_QUERY.flatMap((k) => (raw[k] ? [[k, raw[k]!] as [string, string]] : [])));
  const [res, { t }] = await Promise.all([api(`/directory${query.size ? `?${query}` : ""}`), getWords()]);
  if (!res.ok) throw new Error(`GET /directory failed with ${res.status}`);
  const { items, regions } = (await res.json()) as Directory;
  const w = t.people.directory;
  const filtered = query.size > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={w.title} description={`${w.lede} ${w.count(items.length)}.`} />
      <DirectoryFilters regions={regions} />
      {items.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Contact aria-hidden />}
              title={w.none}
              description={w.noneText}
              actions={filtered ? <Link href="/directory" className="btn btn-sm">{w.clear}</Link> : undefined}
            />
          </CardBody>
        </Card>
      ) : (
        <div className="@container">
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.name}</th>
                  <th scope="col">{w.region}</th>
                  <th scope="col">{w.phone}</th>
                  <th scope="col">{w.email}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className="font-normal">
                      <span className="flex min-w-0 items-center gap-3">
                        <PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false} />
                        <span className="flex min-w-0 flex-col">
                          <span className="font-semibold">{p.name}</span>
                          <span className="text-secondary">{p.title}</span>
                        </span>
                      </span>
                    </th>
                    <td data-label={w.region}>{p.region ?? <Muted>{w.notSet}</Muted>}</td>
                    <td data-label={w.phone} className="whitespace-nowrap">
                      {p.phone ? (
                        <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="link link-primary">{p.phone}</a>
                      ) : (
                        <Muted>{w.notSet}</Muted>
                      )}
                    </td>
                    <td data-label={w.email}>
                      <a href={`mailto:${p.email}`} className="link link-primary break-all">{p.email}</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}
