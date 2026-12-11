import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";
import { getClient, getTeam, listStaff } from "../../data";
import { TeamDialog } from "../../dialogs";
import { AddMemberDialog, EndMemberButton } from "../people-dialogs";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.team.pageTitle };
}

/** CLIENT-05: who works on the case, in what role and since when. Past members stay as history. */
export default async function ClientTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, terms, f } = await getWords();
  const w = t.clients.team;
  const k = t.clients.field;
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
        <p className="max-w-prose text-secondary">{w.lede}</p>
        {open && <AddMemberDialog clientId={client.id} staff={canJoin} />}
      </div>

      <div className="@container">
        <Card>
          <Table stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.person}</th>
                <th scope="col">{w.roleOnCase}</th>
                <th scope="col">{w.dates}</th>
                <th scope="col"><span className="sr-only">{k.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{team.bcba?.name ?? <span className="font-normal text-secondary">{t.clients.record.noBcba}</span>}</th>
                <td data-label={w.role}>
                  {t.clients.record.bcbaSupervisor}
                  <div className="text-secondary">{w.bcbaDoes}</div>
                </td>
                <td data-label={w.dates} className="text-secondary">{w.wholeCase}</td>
                <td className="text-right">{open && <TeamDialog client={client} bcbas={bcbas} />}</td>
              </tr>
              {current.map((m) => (
                <tr key={m.id}>
                  <th scope="row">
                    {m.staff.name}
                    <div className="font-normal text-secondary">{m.staff.title}</div>
                  </th>
                  <td data-label={w.role}>
                    {terms.caseRole[m.role]}
                    {m.note && <div className="text-secondary">{m.note}</div>}
                  </td>
                  <td data-label={w.dates} className="whitespace-nowrap">{w.since(f.month(m.startedOn.slice(0, 7)))}</td>
                  <td className="text-right">{open && <EndMemberButton clientId={client.id} memberId={m.id} name={m.staff.name} />}</td>
                </tr>
              ))}
              {past.map((m) => (
                <tr key={m.id} className="text-secondary">
                  <th scope="row" className="font-normal">
                    {m.staff.name}
                    <div>{m.staff.title}</div>
                  </th>
                  <td data-label={w.role}>
                    {terms.caseRole[m.role]}
                    {m.note && <div>{m.note}</div>}
                  </td>
                  <td data-label={w.dates} className="whitespace-nowrap">{k.range(f.dateShort(m.startedOn), f.dateShort(m.endedOn!))}</td>
                  <td className="text-right"><Badge variant="ghost">{w.past}</Badge></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>

      <Card className="max-w-prose">
        <CardBody className="gap-1">
          <Heading level={2} size={6}>{w.whoSees}</Heading>
          <p className="text-secondary">{w.whoSeesText}</p>
        </CardBody>
      </Card>
    </div>
  );
}
