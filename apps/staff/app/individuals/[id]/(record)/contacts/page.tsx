import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { LastActive } from "@/components/last-active";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getClient, getContacts } from "../../../data";
import { HeldList } from "../../held-list";
import { releaseState } from "./release-state";
import { PortalInviteButton, PortalOffButton, RemoveContactButton } from "../../people-dialogs";
import { TabLede } from "@/components/tab-lede";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.contacts.pageTitle };
}

// slop-ok: the columns of this one table
const KEYS = ["contact", "language", "sharing", "portal"] as const;
type Key = (typeof KEYS)[number];
/** Those who speak for the individual first. */
const START = "sharing";
const SHARING = { ok: 0, warning: 1, error: 2, waiting: 3, muted: 3 } as const;

/** CLIENT-01: the people and places the agency may reach about the client, and how. */
export default async function ClientContactsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const [{ id }, { sort }] = await Promise.all([params, searchParams]);
  const { t, terms, f } = await getWords();
  const w = t.clients.contacts;
  const k0 = t.clients.field;
  const [client, list, can] = await Promise.all([getClient(id), getContacts(id), rights()]);
  if (!client || !list) notFound();
  const open = client.status !== "discharged" && can.clientEdit;
  const items = sortRows(list.items, listSort(sort, KEYS, START), {
    contact: (k) => k.name,
    language: (k) => terms.language[k.language],
    sharing: (k) => SHARING[releaseState(k, list.today, w, f).tone],
    portal: (k) => k.portalInvitedOn,
  });
  const columns: Record<Key, SortColumn<Key>> = {
    contact: { key: "contact", label: w.contact, holds: "text" },
    language: { key: "language", label: k0.language, holds: "text" },
    sharing: { key: "sharing", label: w.sharing, holds: "status" },
    portal: { key: "portal", label: w.portal, holds: "date" },
  };
  const head = (key: Key, className?: string) => <SortHead column={columns[key]} start={START} {...(className ? { className } : {})} />;

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede}>
        {/* D-131: a contact has eight fields, so it is added and changed on its own page. */}
        {open && <Link href={`/individuals/${client.id}/contacts/new`} className="btn">{w.add}</Link>}
      </TabLede>

      {items.length ? (
        <HeldList
          rows={items.map((k) => ({ id: k.id, text: [k.name, terms.contactRelationship[k.relationship], k.detail, terms.language[k.language], k.phone, k.email].filter(Boolean).join(" ") }))}
          find="find"
          columns={Object.values(columns)}
          start={START}
          noMatch={w.noMatch}
        >
          <Card>
            <Table size="sm" stack="3xl">
              <thead>
                <tr>
                  {head("contact")}
                  <th scope="col">{w.phoneEmail}</th>
                  {head("language", "hidden @5xl:table-cell")}
                  <th scope="col" className="hidden @4xl:table-cell">{w.reachedBy}</th>
                  {head("sharing")}
                  {head("portal")}
                  <th scope="col"><span className="sr-only">{k0.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((k) => {
                  const reached = k.contactBy.length ? k.contactBy.map((m) => terms.contactMethod[m]).join(", ") : <span className="text-secondary">{w.notToContact}</span>;
                  return (
                  <RowShown key={k.id} id={k.id}>
                  <tr>
                    <th scope="row" className="font-normal">
                      <span className="flex items-center gap-3">
                      <PersonAvatar name={k.name} photoId={null} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-col">
                      <span className="font-semibold">{k.name}</span>
                      <span className="text-sm text-secondary">
                        {[terms.contactRelationship[k.relationship], k.houseManager ? w.houseManager : null, k.detail].filter(Boolean).join(" · ")}
                        {/* Under 1024 px of table the language joins this line, so the actions keep their room. */}
                        <span className="@5xl:hidden"> · {terms.language[k.language]}</span>
                      </span>
                      </span>
                      </span>
                    </th>
                    <td>
                      <div className="flex flex-col gap-0.5">
                        {k.phone && <a href={`tel:${k.phone.replace(/[^\d+]/g, "")}`} className="link link-hover whitespace-nowrap">{k.phone}</a>}
                        {k.email && <a href={`mailto:${k.email}`} className="link link-hover break-all">{k.email}</a>}
                        <span className="text-secondary @4xl:hidden">{w.reachedByShort}: {reached}</span>
                      </div>
                    </td>
                    <td className="hidden @5xl:table-cell">{terms.language[k.language]}</td>
                    <td className="hidden @4xl:table-cell">{reached}</td>
                    <td data-label={w.sharing}>
                      {(() => {
                        const r = releaseState(k, list.today, w, f);
                        return (
                          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <StateLabel text={r.text} tone={r.tone} />
                            {r.detail && <span className="whitespace-nowrap text-sm text-secondary">{r.detail}</span>}
                          </span>
                        );
                      })()}
                    </td>
                    <td data-label={w.portal}>
                      {k.portalInvitedOn ? (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <StateLabel tone="ok" text={w.since(f.dateShort(k.portalInvitedOn))} />
                          <span className="text-secondary">
                            {w.lastUsed}: <LastActive at={k.portalLastActive} />
                          </span>
                          {open && <PortalOffButton clientId={client.id} contact={k} />}
                        </span>
                      ) : !k.email ? (
                        <span className="text-secondary">{w.needsEmail}</span>
                      ) : open ? (
                        <PortalInviteButton clientId={client.id} contact={k} />
                      ) : (
                        <span className="text-secondary">{w.notInvited}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {open && (
                        <span className="flex justify-end gap-2 @3xl:@max-5xl:flex-col @3xl:@max-5xl:items-end">
                          <Link href={`/individuals/${client.id}/contacts/${k.id}/edit`} className="btn btn-sm max-sm:min-h-11" aria-label={w.editTitle(k.name)}>{t.common.edit}</Link>
                          <RemoveContactButton clientId={client.id} contact={k} />
                        </span>
                      )}
                    </td>
                  </tr>
                  </RowShown>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </HeldList>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Users aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      )}

      <p className="max-w-prose text-sm text-secondary">{w.footnote}</p>
    </div>
  );
}
