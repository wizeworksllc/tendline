import Link from "next/link";
import { Badge, Breadcrumb, Card, CardBody, Collapse, CollapseContent, CollapseTitle, EmptyState, List, ListColGrow, ListRow, Table } from "@wizeworks/silicaui-react";
import type { Credential, CredentialType, StaffDetail, StaffMember } from "@tendline/contracts";
import { Definitions, Muted } from "@/components/definitions";
import { SignInState } from "@/components/sign-in-state";
import { InviteDialog } from "@/app/settings/users/dialogs";
import { StateLabel } from "@/components/state-label";
import { fullName, listName } from "@/lib/clients";
import { words } from "@/lib/words";
import { formatDay } from "@/lib/format";
import { credentialState, languageList, roleList } from "@/lib/staff";
import { getWords } from "@/lib/lang";
import { BOOKABLE_ROLES } from "@tendline/contracts";
import { monthLabel } from "@/lib/billing";
import { ContactDialog, CredentialDialog, HourTargetDialog, RoleDialog, StaffStatusMenu } from "./dialogs";

const days = (c: Credential | null) => c?.daysLeft ?? null;

/** STAFF-01, STAFF-02: one person's record. Credentials first: they decide whether this person can see clients. */
/** edit: the reader writes staff records; invite: they manage sign-ins. A BCBA reading their team gets neither. */
export async function StaffRecord({
  person, types, people, edit, invite, reports, today,
}: { person: StaffDetail; types: CredentialType[]; people: StaffMember[]; edit: boolean; invite: boolean; reports: boolean; today: string }) {
  const { lang } = await getWords();
  const delivers = person.active && person.roles.some((r) => (BOOKABLE_ROLES as readonly string[]).includes(r));
  const replaced = person.history.filter((c) => !c.latest);
  const optional = types.filter((t) => !person.required.some((r) => r.type.id === t.id));
  const problems = person.required.filter((r) => r.state !== "current").length;
  const showClients = (person.active && person.roles.includes("bcba")) || person.clients.length > 0;

  return (
    <article aria-labelledby="staff-name" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/staff">Staff</Link></li>
        <li><span aria-current="page">{person.name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 id="staff-name">{person.name}</h1>
            <Badge variant="soft" color={person.active ? "primary" : undefined}>{person.active ? "Active" : "Inactive"}</Badge>
          </div>
          <p className="text-secondary">
            {person.title}
            {person.region ? `, ${person.region}` : ""}.
            {person.startDate && ` Started ${formatDay(person.startDate)}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {edit && <StaffStatusMenu person={person} />}
        </div>
      </header>

      <section aria-labelledby="creds" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="creds">Credentials</h2>
            <p className="text-secondary">
              {!person.active
                ? "Kept on file. Expiry is not tracked while this person is inactive."
                : person.required.length === 0
                ? "No credential is required for these roles."
                : problems
                  ? `${problems} of ${person.required.length} required credentials need attention.`
                  : `All ${person.required.length} required credentials are current.`}
            </p>
          </div>
          {edit && person.active && types.length > 0 && <CredentialDialog person={person} types={types} label="Add credential" />}
        </div>

        {person.required.length > 0 && (
          <CredentialRows
            rows={person.required.map((r) => ({
              key: r.type.id,
              name: r.type.name,
              credential: r.credential,
              state: credentialState(r.state, days(r.credential), lang),
              // A credential that never expires is added once; there is nothing to renew.
              action:
                edit && person.active && (!r.credential || r.type.expires) ? (
                  <CredentialDialog person={person} types={types} renew={r.type} label={r.credential ? "Renew" : "Add"} />
                ) : null,
            }))}
          />
        )}

        {person.history.some((c) => c.latest && optional.some((t) => t.id === c.type.id)) && (
          <>
            <h3 className="pt-2">Also on file</h3>
            <CredentialRows
              rows={person.history
                .filter((c) => c.latest && optional.some((t) => t.id === c.type.id))
                .map((c) => ({ key: c.id, name: c.type.name, credential: c, state: credentialState(c.state, days(c), lang), action: null }))}
            />
          </>
        )}

        {replaced.length > 0 && (
          <Collapse ghost>
            <CollapseTitle>{replaced.length} earlier credential{replaced.length === 1 ? "" : "s"}</CollapseTitle>
            <CollapseContent>
              <CredentialRows
                rows={replaced.map((c) => ({ key: c.id, name: c.type.name, credential: c, state: { text: "Replaced", tone: "muted" as const }, action: null }))}
              />
            </CollapseContent>
          </Collapse>
        )}
      </section>

      <div className={`grid gap-6 ${showClients ? "xl:grid-cols-3" : "lg:grid-cols-2"}`}>
        <section aria-labelledby="contact" className="flex flex-col gap-3">
          <div className="flex min-h-9 items-baseline justify-between gap-3">
            <h2 id="contact">Contact</h2>
            {edit && <ContactDialog person={person} />}
          </div>
          <Definitions
            rows={[
              ["Email", <a key="e" href={`mailto:${person.email}`} className="link link-primary break-all">{person.email}</a>],
              [
                "Phone",
                person.phone ? (
                  <a key="p" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="link link-primary">{person.phone}</a>
                ) : (
                  <Muted key="p">Not set</Muted>
                ),
              ],
              ["Languages", languageList(person.languages, lang)],
              ["Started", person.startDate ? formatDay(person.startDate) : <Muted key="s">Not set</Muted>],
            ]}
          />
        </section>

        <section aria-labelledby="role" className="flex flex-col gap-3">
          <div className="flex min-h-9 items-baseline justify-between gap-3">
            <h2 id="role">Role and team</h2>
            {edit && <RoleDialog person={person} people={people} />}
          </div>
          <Definitions
            rows={[
              ["Roles", roleList(person.roles, lang)],
              [
                "Supervisor",
                person.supervisor ? (
                  <Link key="s" href={`/staff/${person.supervisor.id}`} className="link link-primary">{person.supervisor.name}</Link>
                ) : (
                  <Muted key="s">None</Muted>
                ),
              ],
              [
                "Reports",
                person.reports.length ? (
                  <ul key="r" className="flex flex-col gap-1">
                    {person.reports.map((p) => (
                      <li key={p.id}>
                        <Link href={`/staff/${p.id}`} className="link link-primary">{p.name}</Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Muted key="r">Nobody</Muted>
                ),
              ],
              ["Region", person.region ?? <Muted key="g">Not set</Muted>],
              ["Payroll ID", person.payrollId ? <span key="y" className="font-mono">{person.payrollId}</span> : <Muted key="y">Not set</Muted>],
              [
                "Sign-in",
                <div key="i" className="flex flex-wrap items-start justify-between gap-2">
                  <SignInState person={person} />
                  {invite && person.active && person.signIn !== "ready" && <InviteDialog person={person} />}
                </div>,
              ],
              ...(delivers ? [["Hour target", <HourTarget key="t" person={person} edit={edit} reports={reports} today={today} />] as [string, React.ReactNode]] : []),
            ]}
          />
        </section>

        {showClients && (
          <section aria-labelledby="caseload" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-baseline justify-between gap-3">
              <h2 id="caseload">Clients</h2>
              {person.clients.length > 0 && <Badge variant="soft">{person.clients.length}</Badge>}
            </div>
            {person.clients.length ? (
              <Card className="max-h-[22rem] overflow-y-auto">
                <List hover>
                  {person.clients.map((c) => (
                    <ListRow key={c.id}>
                      <ListColGrow>
                        <Link href={`/clients/${c.id}`} className="link link-primary" aria-label={fullName(c)}>{listName(c)}</Link>
                      </ListColGrow>
                      {c.status !== "active" && <Badge variant="ghost">{words.clientStatus[c.status]}</Badge>}
                    </ListRow>
                  ))}
                </List>
              </Card>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState size="sm" title="No clients yet" description="Choose the BCBA on a client's page." />
                </CardBody>
              </Card>
            )}
          </section>
        )}
      </div>
    </article>
  );
}

interface Row {
  key: string;
  name: string;
  credential: Credential | null;
  state: ReturnType<typeof credentialState> | { text: string; tone: "muted" };
  action: React.ReactNode;
}

/** A table that stacks each credential into a block on a narrow screen. */
function CredentialRows({ rows }: { rows: Row[] }) {
  return (
    <Card>
      <Table stack="xl">
        <thead>
          <tr>
            <th scope="col">Credential</th>
            <th scope="col">Number</th>
            <th scope="col">Issued</th>
            <th scope="col">Expires</th>
            <th scope="col">Status</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.name}</th>
              <td data-label="Number" className="font-mono">{r.credential?.number}</td>
              <td data-label="Issued" className="whitespace-nowrap">{r.credential?.issuedOn && formatDay(r.credential.issuedOn)}</td>
              <td data-label="Expires" className="whitespace-nowrap">
                {r.credential && (r.credential.expiresOn ? formatDay(r.credential.expiresOn) : <Muted>Does not expire</Muted>)}
              </td>
              <td><StateLabel {...r.state} /></td>
              <td className="text-right">{r.action}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** DASH-04: the target that holds this month, any that start later, and a link to this month's hours. */
function HourTarget({ person, edit, reports, today }: { person: StaffDetail; edit: boolean; reports: boolean; today: string }) {
  const month = today.slice(0, 7);
  const now = person.hourTargets.find((t) => t.startsOn <= month);
  const later = person.hourTargets.filter((t) => t.startsOn > month).reverse();
  const current = now && now.hours > 0 ? now.hours : null;
  return (
    <span id="hour-target" className="flex scroll-mt-6 flex-col items-end gap-1 text-end">
      <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        {current === null ? <Muted>Not set</Muted> : <span>{current} h a month</span>}
        {edit && <HourTargetDialog person={person} current={current} />}
      </span>
      {later.map((t) => (
        <span key={t.startsOn} className="text-sm text-secondary">
          {t.hours > 0 ? `${t.hours} h a month` : "No target"} from {monthLabel(t.startsOn)}
        </span>
      ))}
      {reports && <Link href={`/reports/hours?staff=${person.id}`} className="link link-primary text-sm">Hours this month</Link>}
    </span>
  );
}
