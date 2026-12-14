import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Input, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { ROLE_ACCESS, ROLE_CAPABILITIES, ROLE_CLIENT_SCOPE, STAFF_ROLES, clientScopeOf, type RoleAccess, type StaffList, type StaffRole } from "@tendline/contracts";
import { Search, Users } from "@tendline/ui/icons";
import { RangeSelect } from "@/components/range-select";
import { SettingsPage } from "@/components/settings/settings-page";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { AddStaffDialog } from "@/app/staff/dialogs";
import { getPeople, getPortalUsers } from "./data";
import { LastActive } from "@/components/last-active";
import { PortalUsersTable } from "./portal-users";
import { InviteDialog, RolesDialog } from "./dialogs";
import { SignInState } from "@/components/sign-in-state";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.users.label };
}

const BASE = "/settings/users";

/** PLAT-01, PORTAL-01: who has a staff account, who can sign in to the portal, and what each role can do. */
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ view?: string; role?: string; q?: string }> }) {
  const query = await searchParams;
  const roles = query.view === "roles";
  const portal = query.view === "portal";
  const role = STAFF_ROLES.find((r) => r === query.role) ?? "owner";
  const [people, portalUsers, { t }] = await Promise.all([getPeople(), getPortalUsers(), getWords()]);
  const w = t.settings.users;
  // Staff names are not about clients, so the search can live in the address.
  const q = query.q?.trim().slice(0, 80) ?? "";
  const typed = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = typed.length ? people.items.filter((p) => typed.every((x) => `${p.name} ${p.email}`.toLowerCase().includes(x))) : people.items;

  return (
    <SettingsPage title={t.shared.settingsNav.pages.users.label} description={w.lede} actions={<AddStaffDialog people={people.items} />}>
      <section aria-label={roles ? w.roles : portal ? w.portal.tab : w.people} className="flex flex-col gap-3">
        <StatusTabs
          label={w.show}
          tabs={[
            { label: w.people, href: BASE, count: people.counts.active, current: !roles && !portal },
            { label: w.portal.tab, href: `${BASE}?view=portal`, count: portalUsers.items.length, current: portal },
            { label: w.roles, href: `${BASE}?view=roles`, current: roles },
          ]}
        />
        {portal && <p className="max-w-prose text-secondary">{w.portal.lede}</p>}
        {!roles && !portal && (
          <form role="search" action={BASE} className="relative w-full sm:w-72">
            <label htmlFor="people-q" className="sr-only">{w.searchPeople}</label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
            <Input id="people-q" name="q" type="search" defaultValue={q} placeholder={w.searchPeople} className="w-full pl-9" enterKeyHint="search" />
          </form>
        )}
        {roles ? <Roles role={role} /> : portal ? <PortalUsersTable people={portalUsers.items} /> : q && !found.length ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.noMatch} description={w.noMatchText} />
            </CardBody>
          </Card>
        ) : (
          <PeopleTable people={{ ...people, items: found }} />
        )}
      </section>
      {roles && <Rules />}
    </SettingsPage>
  );
}

async function PeopleTable({ people }: { people: StaffList }) {
  const { t, terms } = await getWords();
  const w = t.settings.users;
  const inactive = people.counts.inactive;
  if (!people.items.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={<Users aria-hidden />} title={w.none} description={w.noneText} />
        </CardBody>
      </Card>
    );
  }
  return (
    <>
      <Card>
        {/*
          Compact like Approvals: every row is two short lines at most, and no header wraps. The whole row opens
          the staff record (D-64); Invite and Change roles sit on top of it. The sign-in badge carries its
          two-step note as a tooltip (the record shows it in full), and the last activity goes under it.
        */}
        <Table size="sm" stack="2xl" className="[&_thead_th]:whitespace-nowrap">
          <thead>
            <tr>
              <th scope="col">{w.person}</th>
              <th scope="col">{w.roles}</th>
              <th scope="col">{w.signIn}</th>
              <th scope="col">
                <span className="sr-only">{t.settings.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {people.items.map((p) => (
              <tr key={p.id} className="row-link-host">
                <th scope="row" className="max-w-64 font-normal">
                  <Link href={`/staff/${p.id}`} className="row-link block truncate font-semibold">{p.name}</Link>
                  <div className="truncate text-sm text-secondary" title={p.email}>{p.email}</div>
                </th>
                <td data-label={w.roles} className="max-w-60">
                  {/* One line each; a long list is whole in the tooltip and on the staff record. */}
                  <div className="truncate" title={p.roles.map((r) => terms.staffRole[r]).join(", ")}>{p.roles.map((r) => terms.staffRole[r]).join(", ")}</div>
                  <div className="truncate text-sm text-secondary">{w.sees(terms.clientScopeShort[clientScopeOf(p.roles)])}</div>
                </td>
                <td data-label={w.signIn}>
                  <SignInState person={p} badgeOnly />
                  <div className="whitespace-nowrap text-sm text-secondary">{w.lastActive}: <LastActive at={p.lastActive} /></div>
                </td>
                <td className="whitespace-nowrap text-right">
                  <div className="row-link-over flex justify-end gap-2">
                    {p.signIn !== "ready" && <InviteDialog person={p} />}
                    <RolesDialog person={p} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {inactive > 0 && (
        <p className="text-secondary">
          {w.inactive(inactive)}{" "}
          <Link href="/staff?status=inactive" className="link link-primary">{w.seeInactive}</Link>
        </p>
      )}
    </>
  );
}

/** One cell of the roles table: what the role can do, and to what. */
async function Access({ access }: { access: RoleAccess | undefined }) {
  const { t, terms } = await getWords();
  if (!access) {
    return (
      <>
        <span aria-hidden className="text-secondary">—</span>
        <span className="sr-only">{t.settings.users.noAccess}</span>
      </>
    );
  }
  // A dashboard row names the dashboard: "See" would add nothing.
  if (access.scope?.endsWith("_dashboard")) return <>{terms.accessScope[access.scope]}</>;
  const can = access.can.map((c, i) => (i ? terms.accessLevel[c].toLocaleLowerCase() : terms.accessLevel[c])).join(", ");
  return (
    <>
      <div>{can}</div>
      {access.scope && <div className="text-secondary">{terms.accessScope[access.scope]}</div>}
    </>
  );
}

/** The whole table where there is room; on a phone, one role at a time. */
async function Roles({ role }: { role: StaffRole }) {
  const { t, terms } = await getWords();
  const w = t.settings.users;
  return (
    <div className="@container">
      <div className="hidden @3xl:block">
        <RolesTable />
      </div>
      <div className="flex flex-col gap-3 @3xl:hidden">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="font-semibold">{w.role}</span>
          <RangeSelect label={w.role} param="role" value={role} fallback="owner" options={STAFF_ROLES.map((r) => ({ value: r, label: terms.staffRole[r] }))} />
        </div>
        <Card>
          <List>
            <ListRow>
              <div className="flex flex-col">
                <span className="font-semibold">{w.clientsSeen}</span>
                <span>{terms.clientScope[ROLE_CLIENT_SCOPE[role]]}</span>
              </div>
            </ListRow>
            {ROLE_CAPABILITIES.map((c) => (
              <ListRow key={c}>
                <div className="flex flex-col">
                  <span className="font-semibold">{terms.roleCapability[c]}</span>
                  <Access access={ROLE_ACCESS[c][role]} />
                </div>
              </ListRow>
            ))}
          </List>
        </Card>
      </div>
    </div>
  );
}

async function RolesTable() {
  const { t, terms } = await getWords();
  const w = t.settings.users;
  return (
    <Card>
      <Table size="sm">
        <thead>
          <tr>
            <th scope="col">{w.can}</th>
            {STAFF_ROLES.map((r) => (
              <th key={r} scope="col">{terms.staffRole[r]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{w.clientsSeen}</th>
            {STAFF_ROLES.map((r) => (
              <td key={r}>{terms.clientScope[ROLE_CLIENT_SCOPE[r]]}</td>
            ))}
          </tr>
          {ROLE_CAPABILITIES.map((c) => (
            <tr key={c}>
              <th scope="row">{terms.roleCapability[c]}</th>
              {STAFF_ROLES.map((r) => (
                <td key={r}>
                  <Access access={ROLE_ACCESS[c][r]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** PLAT-01 rules the API and database hold to, whatever the role. */
async function Rules() {
  const { t } = await getWords();
  const w = t.settings.users;
  return (
    <section aria-labelledby="rules" className="flex flex-col gap-3">
      <Heading level={2} size={5} id="rules">{w.rulesTitle}</Heading>
      <Card>
        <List>
          <ListRow>{w.rule.everything}</ListRow>
          <ListRow>{w.rule.ownRoles}</ListRow>
          <ListRow>{w.rule.owner}</ListRow>
          <ListRow>{w.rule.ownVisit}</ListRow>
        </List>
      </Card>
    </section>
  );
}
