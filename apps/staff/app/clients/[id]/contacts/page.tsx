import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { LEGAL_REPRESENTATIVES, type ClientContact } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { LastActive } from "@/components/last-active";
import { StateLabel, type Tone } from "@/components/state-label";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { getClient, getContacts } from "../../data";
import { ContactDialog, PortalInviteButton, PortalOffButton, RemoveContactButton } from "../people-dialogs";
import { TabLede } from "@/components/tab-lede";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.contacts.pageTitle };
}

/** Days before a release ends when it shows as ending soon. */
const SOON_DAYS = 30;

/** Whether the agency may share with a contact: they speak for the client, or a release covers today. */
function releaseState(k: ClientContact, today: string, w: StaffWords["clients"]["contacts"], f: StaffFormat): { text: string; tone: Tone } {
  if (LEGAL_REPRESENTATIVES.includes(k.relationship)) return { text: w.speaksFor, tone: "ok" };
  if (!k.releaseExpiresOn) return { text: w.noRelease, tone: "warning" };
  if (k.releaseExpiresOn < today) return { text: w.releaseEnded(f.dateShort(k.releaseExpiresOn)), tone: "error" };
  const days = Math.round((Date.parse(`${k.releaseExpiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return { text: w.releaseUntil(f.dateShort(k.releaseExpiresOn)), tone: days <= SOON_DAYS ? "warning" : "ok" };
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
        {open && <ContactDialog clientId={client.id} homeLanguage={client.language} />}
      </TabLede>

      {list.items.length ? (
        <div className="@container">
          <Card>
            <Table stack="2xl">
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
                    <td data-label={w.phoneEmail}>
                      <div className="flex flex-col gap-0.5">
                        {k.phone && <a href={`tel:${k.phone.replace(/[^\d+]/g, "")}`} className="link link-hover whitespace-nowrap">{k.phone}</a>}
                        {k.email && <a href={`mailto:${k.email}`} className="link link-hover break-all">{k.email}</a>}
                        <span className="text-secondary @4xl:hidden">{w.reachedByShort}: {reached}</span>
                      </div>
                    </td>
                    <td className="hidden @5xl:table-cell">{terms.language[k.language]}</td>
                    <td className="hidden @4xl:table-cell">{reached}</td>
                    <td data-label={w.sharing}>
                      <StateLabel {...releaseState(k, list.today, w, f)} />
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
                        <span className="inline-flex gap-1">
                          <ContactDialog clientId={client.id} contact={k} />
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
