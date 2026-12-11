import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { LEGAL_REPRESENTATIVES, type ClientContact } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";
import { getClient, getContacts } from "../../data";
import { ContactDialog, PortalInviteButton, PortalOffButton, RemoveContactButton } from "../people-dialogs";
import { rights } from "@/lib/rights";

export const metadata: Metadata = { title: "Client contacts" };

/** Days before a release ends when it shows as ending soon. */
const SOON_DAYS = 30;

/** Whether the agency may share with a contact: they speak for the client, or a release covers today. */
function releaseState(k: ClientContact, today: string): { text: string; tone: Tone } {
  if (LEGAL_REPRESENTATIVES.includes(k.relationship)) return { text: "Speaks for the client", tone: "ok" };
  if (!k.releaseExpiresOn) return { text: "No release signed", tone: "warning" };
  if (k.releaseExpiresOn < today) return { text: `Release ended ${formatShortDay(k.releaseExpiresOn)}`, tone: "error" };
  const days = Math.round((Date.parse(`${k.releaseExpiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return { text: `Release until ${formatShortDay(k.releaseExpiresOn)}`, tone: days <= SOON_DAYS ? "warning" : "ok" };
}

/** CLIENT-01: the people and places the agency may reach about the client, and how. */
export default async function ClientContactsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, list, can] = await Promise.all([getClient(id), getContacts(id), rights()]);
  if (!client || !list) notFound();
  const open = client.status !== "discharged" && can.clientEdit;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">
          Who to reach about the client, and how. The Service Coordinator is on the Overview.
        </p>
        {open && <ContactDialog clientId={client.id} />}
      </div>

      {list.items.length ? (
        <div className="@container">
          <Card>
            <Table stack="2xl">
              <thead>
                <tr>
                  <th scope="col">Contact</th>
                  <th scope="col">Phone and email</th>
                  <th scope="col">Language</th>
                  <th scope="col">May be reached by</th>
                  <th scope="col">Sharing</th>
                  <th scope="col">Family portal</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((k) => (
                  <tr key={k.id}>
                    <th scope="row">
                      {k.name}
                      <div className="font-normal text-secondary">
                        {[words.contactRelationship[k.relationship], k.detail].filter(Boolean).join(" · ")}
                      </div>
                    </th>
                    <td data-label="Phone and email">
                      <div className="flex flex-col gap-0.5">
                        {k.phone && <a href={`tel:${k.phone.replace(/[^\d+]/g, "")}`} className="link link-hover whitespace-nowrap">{k.phone}</a>}
                        {k.email && <a href={`mailto:${k.email}`} className="link link-hover break-all">{k.email}</a>}
                      </div>
                    </td>
                    <td data-label="Language">{words.language[k.language]}</td>
                    <td data-label="Reached by">
                      {k.contactBy.length ? k.contactBy.map((m) => words.contactMethod[m]).join(", ") : <span className="text-secondary">Not to be contacted</span>}
                    </td>
                    <td data-label="Sharing">
                      <StateLabel {...releaseState(k, list.today)} />
                    </td>
                    <td data-label="Family portal">
                      {k.portalInvitedOn ? (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <StateLabel tone="ok" text={`Since ${formatShortDay(k.portalInvitedOn)}`} />
                          {open && <PortalOffButton clientId={client.id} contact={k} />}
                        </span>
                      ) : !k.email ? (
                        <span className="text-secondary">Needs an email</span>
                      ) : open ? (
                        <PortalInviteButton clientId={client.id} contact={k} />
                      ) : (
                        <span className="text-secondary">Not invited</span>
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
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Users aria-hidden />} title="No contacts yet" description="Add the guardian or parent first: they sign plans and consents." />
          </CardBody>
        </Card>
      )}

      <p className="max-w-prose text-sm text-secondary">
        Texts never name the client or anything about their care. Anyone who does not speak for the client needs a current release before staff share anything with them. The family portal shows only the plans sent to a contact and the files marked as shared; its emails never name the client.
      </p>
    </div>
  );
}
