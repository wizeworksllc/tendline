import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, type TeamMember } from "@tendline/contracts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getClient, getTeam, listStaff } from "../../../data";
import { TeamDialog } from "../../../dialogs";
import { AddMemberDialog, EndMemberButton } from "../../people-dialogs";
import { TabLede } from "@/components/tab-lede";
import { rights } from "@/lib/rights";
import { HeldList } from "../../held-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.team.pageTitle };
}

// slop-ok: the columns of this one table
const KEYS = ["person", "role", "dates", "state"] as const;
type Key = (typeof KEYS)[number];
/** The BCBA supervisor, then the people on the case now, then past ones. */
const START = "state";
const BCBA = "bcba";

/** CLIENT-05: who works on the case, in what role and since when. Past members stay as history. */
export default async function ClientTeamPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const [{ id }, { sort }] = await Promise.all([params, searchParams]);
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
  const rows: { id: string; name: string | null; title: string | null; role: string; does: string; member: TeamMember | null }[] = [
    { id: BCBA, name: team.bcba?.name ?? null, title: null, role: t.clients.record.bcbaSupervisor, does: w.bcbaDoes, member: null },
    ...team.members.map((m) => ({ id: m.id, name: m.staff.name, title: m.staff.title, role: terms.caseRole[m.role], does: m.note, member: m })),
  ];
  const items = sortRows(rows, listSort(sort, KEYS, START), {
    person: (m) => m.name,
    role: (m) => m.role,
    dates: (m) => m.member?.startedOn,
    state: (m) => (!m.member ? 0 : m.member.endedOn === null ? 1 : 2),
  });
  const columns: Record<Key, SortColumn<Key>> = {
    person: { key: "person", label: w.person, holds: "text" },
    role: { key: "role", label: w.roleOnCase, holds: "text" },
    dates: { key: "dates", label: w.dates, holds: "date" },
    state: { key: "state", label: w.state, holds: "status" },
  };
  const canJoin = everyone.filter((s) => s.roles.some((r) => r === "consultant" || r === "bcba" || r === "crisis"));
  const open = client.status !== "discharged" && can.clientEdit;

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede}>
        {open && <AddMemberDialog clientId={client.id} staff={canJoin} />}
      </TabLede>

      <HeldList
        rows={items.map((m) => ({ id: m.id, text: [m.name, m.title, m.role, m.does].filter(Boolean).join(" ") }))}
        find="find"
        columns={Object.values(columns)}
        start={START}
        noMatch={w.noMatch}
      >
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                {KEYS.map((key) => <SortHead key={key} column={columns[key]} start={START} />)}
                <th scope="col"><span className="sr-only">{k.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => {
                const past = Boolean(m.member?.endedOn);
                return (
                  <RowShown key={m.id} id={m.id}>
                    <tr>
                      <th scope="row" className="font-normal">
                        <span className="flex items-center gap-3">
                          <PersonAvatar name={m.name ?? "?"} photoId={null} size="sm" label={false} className="flex-none" />
                          <span className="flex min-w-0 flex-col">
                            <span className={m.name ? "font-semibold" : "text-secondary"}>{m.name ?? t.clients.record.noBcba}</span>
                            {m.title && <span className="text-sm text-secondary">{m.title}</span>}
                          </span>
                        </span>
                      </th>
                      <td>
                        {m.role}
                        {m.does && <div className="text-sm text-secondary">{m.does}</div>}
                      </td>
                      <td className="whitespace-nowrap">
                        {!m.member ? <span className="text-secondary">{w.wholeCase}</span> : m.member.endedOn ? k.range(f.dateShort(m.member.startedOn), f.dateShort(m.member.endedOn)) : w.since(f.month(m.member.startedOn.slice(0, 7)))}
                      </td>
                      <td>{past ? <StateLabel text={w.past} tone="muted" /> : m.name && <StateLabel text={w.now} tone="ok" />}</td>
                      <td className="text-right">
                        {open && (!m.member ? <TeamDialog client={client} bcbas={bcbas} /> : !past && <EndMemberButton clientId={client.id} memberId={m.id} name={m.member.staff.name} />)}
                      </td>
                    </tr>
                  </RowShown>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </HeldList>

      <Card className="max-w-prose">
        <CardBody className="gap-1">
          <Heading level={2} size={6}>{w.whoSees}</Heading>
          <p className="text-secondary">{w.whoSeesText}</p>
        </CardBody>
      </Card>
    </div>
  );
}
