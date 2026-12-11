import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";
import { getClient, getTeam, listStaff } from "../../data";
import { TeamDialog } from "../../dialogs";
import { AddMemberDialog, EndMemberButton } from "../people-dialogs";
import { rights } from "@/lib/rights";

export const metadata: Metadata = { title: "Client team" };

const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** CLIENT-05: who works on the case, in what role and since when. Past members stay as history. */
export default async function ClientTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const can = await rights();
  const [client, team, everyone, bcbas] = await Promise.all([
    getClient(id),
    getTeam(id),
    can.clientEdit ? listStaff() : Promise.resolve([]),
    can.clientEdit ? listStaff("bcba") : Promise.resolve([]),
  ]);
  if (!client || !team) notFound();
  const current = team.members.filter((m) => m.endedOn === null);
  const past = team.members.filter((m) => m.endedOn !== null);
  const canJoin = everyone.filter((s) => s.roles.some((r) => r === "consultant" || r === "bcba" || r === "crisis"));
  const open = client.status !== "discharged" && can.clientEdit;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">The BCBA supervisor and everyone who works on this case. Taking someone off keeps the record of when they were on it.</p>
        {open && <AddMemberDialog clientId={client.id} staff={canJoin} />}
      </div>

      <div className="@container">
        <Card>
          <Table stack="xl">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role on this case</th>
                <th scope="col">Dates</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{team.bcba?.name ?? <span className="font-normal text-secondary">No BCBA yet</span>}</th>
                <td data-label="Role">
                  BCBA supervisor
                  <div className="text-secondary">Approves visits and notes, writes plans</div>
                </td>
                <td data-label="Dates" className="text-secondary">For the whole case</td>
                <td className="text-right">{open && <TeamDialog client={client} bcbas={bcbas} />}</td>
              </tr>
              {current.map((m) => (
                <tr key={m.id}>
                  <th scope="row">
                    {m.staff.name}
                    <div className="font-normal text-secondary">{m.staff.title}</div>
                  </th>
                  <td data-label="Role">
                    {words.caseRole[m.role]}
                    {m.note && <div className="text-secondary">{m.note}</div>}
                  </td>
                  <td data-label="Dates" className="whitespace-nowrap">Since {month(m.startedOn)}</td>
                  <td className="text-right">{open && <EndMemberButton clientId={client.id} memberId={m.id} name={m.staff.name} />}</td>
                </tr>
              ))}
              {past.map((m) => (
                <tr key={m.id} className="text-secondary">
                  <th scope="row" className="font-normal">
                    {m.staff.name}
                    <div>{m.staff.title}</div>
                  </th>
                  <td data-label="Role">
                    {words.caseRole[m.role]}
                    {m.note && <div>{m.note}</div>}
                  </td>
                  <td data-label="Dates" className="whitespace-nowrap">{formatShortDay(m.startedOn)} to {formatShortDay(m.endedOn!)}</td>
                  <td className="text-right"><Badge variant="ghost">Past</Badge></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>

      <Card className="max-w-prose">
        <CardBody className="gap-1">
          <Heading level={2} size={6}>Who sees the client&apos;s full name</Heading>
          <p className="text-secondary">
            The people on the team now, operations, the owner and billing. Everyone else sees initials. This takes effect when sign-in is turned on; a change to the team counts from their next page.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
