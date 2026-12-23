import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { Users } from "@tendline/ui/icons";
import { LastActive } from "@/components/last-active";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getClient, getContacts } from "../../../data";
import { releaseState } from "./release-state";
import { PortalInviteButton, PortalOffButton, RemoveContactButton } from "../../people-dialogs";
import { TabLede } from "@/components/tab-lede";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.contacts.pageTitle };
}


/** CLIENT-01: the people and places the agency may reach about the client, and how. */
export default async function ClientContactsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, terms, f } = await getWords();
  const w = t.clients.contacts;
  const k0 = t.clients.field;
  const [client, list, can] = await Promise.all([getClient(id), getContacts(id), rights()]);
  if (!client || !list) notFound();
  const open = client.status !== "discharged" && can.clientEdit;

  return (
    <div className="flex flex-col gap-4">
      <TabLede text={w.lede}>
        {/* D-131: a contact has eight fields, so it is added and changed on its own page. */}
        {open && <Link href={`/individuals/${client.id}/contacts/new`} className="btn">{w.add}</Link>}
      </TabLede>

      {list.items.length ? (
        <div className="@container">
          <Card>
            <Table size="sm" stack="2xl">
              <thead>
                <tr>
                  <th scope="col">{w.contact}</th>
                  <th scope="col">{w.phoneEmail}</th>
                  <th scope="col" className="hidden @5xl:table-cell">{k0.language}</th>
                  <th scope="col" className="hidden @4xl:table-cell">{w.reachedBy}</th>
                  <th scope="col">{w.sharing}</th>
                  <th scope="col">{w.portal}</th>
                  <th scope="col"><span className="sr-only">{k0.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((k) => {
                  const reached = k.contactBy.length ? k.contactBy.map((m) => terms.contactMethod[m]).join(", ") : <span className="text-secondary">{w.notToContact}</span>;
                  return (
                  <tr key={k.id}>
                    <th scope="row">
                      {k.name}
                      <div className="font-normal text-secondary">
                        {[terms.contactRelationship[k.relationship], k.houseManager ? w.houseManager : null, k.detail].filter(Boolean).join(" · ")}
                        {/* Under 1024 px of table the language joins this line, so the actions keep their room. */}
                        <span className="@5xl:hidden"> · {terms.language[k.language]}</span>
                      </div>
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
                        <span className="flex justify-end gap-2">
                          <Link href={`/individuals/${client.id}/contacts/${k.id}/edit`} className="btn btn-sm max-sm:min-h-11" aria-label={w.editTitle(k.name)}>{t.common.edit}</Link>
                          <RemoveContactButton clientId={client.id} contact={k} />
                        </span>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </div>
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
