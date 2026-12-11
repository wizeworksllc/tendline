import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Input, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { ROLE_ACCESS, ROLE_CAPABILITIES, ROLE_CLIENT_SCOPE, STAFF_ROLES, clientScopeOf, type RoleAccess, type StaffList, type StaffRole } from "@tendline/contracts";
import { Search, Users } from "@tendline/ui/icons";
import { RangeSelect } from "@/components/range-select";
import { SettingsPage } from "@/components/settings/settings-page";
import { StatusTabs } from "@/components/status-tabs";
import { words } from "@/lib/words";
import { AddStaffDialog } from "@/app/staff/dialogs";
import { getPeople } from "./data";
import { InviteDialog, RolesDialog } from "./dialogs";
import { SignInState } from "@/components/sign-in-state";

export const metadata: Metadata = { title: "Users and roles" };

const BASE = "/settings/users";

/** PLAT-01: who has a staff account and what each role can do. */
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ view?: string; role?: string; q?: string }> }) {
  const query = await searchParams;
  const roles = query.view === "roles";
  const role = STAFF_ROLES.find((r) => r === query.role) ?? "owner";
  const people = await getPeople();
  // Staff names are not about clients, so the search can live in the address.
  const q = query.q?.trim().slice(0, 80) ?? "";
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = terms.length ? people.items.filter((p) => terms.every((w) => `${p.name} ${p.email}`.toLowerCase().includes(w))) : people.items;

  return (
    <SettingsPage
      title="Users and roles"
      description="Who has a staff account, which roles they hold and what each role can do. Roles decide what a person can open and whose clients they see."
      actions={<AddStaffDialog people={people.items} />}
    >
      <section aria-label={roles ? "Roles" : "People"} className="flex flex-col gap-3">
        <StatusTabs
          label="Show"
          tabs={[
            { label: "People", href: BASE, count: people.counts.active, current: !roles },
            { label: "Roles", href: `${BASE}?view=roles`, current: roles },
          ]}
        />
        {!roles && (
          <form role="search" action={BASE} className="relative w-full sm:w-72">
            <label htmlFor="people-q" className="sr-only">Search people</label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
            <Input id="people-q" name="q" type="search" defaultValue={q} placeholder="Search people" className="w-full pl-9" enterKeyHint="search" />
          </form>
        )}
        {roles ? <Roles role={role} /> : q && !found.length ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title="No one by that name or email" description="Try part of a name, or clear the search." />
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

function PeopleTable({ people }: { people: StaffList }) {
  const inactive = people.counts.inactive;
  if (!people.items.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={<Users aria-hidden />} title="No staff accounts yet" description="Add the first person. Give at least one person the Owner role." />
        </CardBody>
      </Card>
    );
  }
  return (
    <>
      <Card>
        <Table stack="2xl">
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Roles</th>
              <th scope="col">Clients they see</th>
              <th scope="col">Sign-in</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {people.items.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="font-normal">
                  <Link href={`/staff/${p.id}`} className="link link-hover font-semibold">{p.name}</Link>
                  <div className="text-secondary">{p.email}</div>
                </th>
                <td data-label="Roles">{p.roles.map((r) => words.staffRole[r]).join(", ")}</td>
                <td data-label="Clients they see">{words.clientScope[clientScopeOf(p.roles)]}</td>
                <td data-label="Sign-in">
                  <SignInState person={p} />
                </td>
                <td className="whitespace-nowrap text-right">
                  <div className="flex justify-end gap-2">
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
          {inactive === 1 ? "1 person is inactive and has" : `${inactive} people are inactive and have`} no access.{" "}
          <Link href="/staff?status=inactive" className="link link-primary">See inactive staff</Link>
        </p>
      )}
    </>
  );
}

/** One cell of the roles table: what the role can do, and to what. */
function Access({ access }: { access: RoleAccess | undefined }) {
  if (!access) {
    return (
      <>
        <span aria-hidden className="text-secondary">—</span>
        <span className="sr-only">No access</span>
      </>
    );
  }
  // A dashboard row names the dashboard: "See" would add nothing.
  if (access.scope?.endsWith("_dashboard")) return <>{words.accessScope[access.scope]}</>;
  const can = access.can.map((c, i) => (i ? words.accessLevel[c].toLocaleLowerCase() : words.accessLevel[c])).join(", ");
  return (
    <>
      <div>{can}</div>
      {access.scope && <div className="text-secondary">{words.accessScope[access.scope]}</div>}
    </>
  );
}

/** The whole table where there is room; on a phone, one role at a time. */
function Roles({ role }: { role: StaffRole }) {
  return (
    <div className="@container">
      <div className="hidden @3xl:block">
        <RolesTable />
      </div>
      <div className="flex flex-col gap-3 @3xl:hidden">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="font-semibold">Role</span>
          <RangeSelect label="Role" param="role" value={role} fallback="owner" options={STAFF_ROLES.map((r) => ({ value: r, label: words.staffRole[r] }))} />
        </div>
        <Card>
          <List>
            <ListRow>
              <div className="flex flex-col">
                <span className="font-semibold">Clients they see</span>
                <span>{words.clientScope[ROLE_CLIENT_SCOPE[role]]}</span>
              </div>
            </ListRow>
            {ROLE_CAPABILITIES.map((c) => (
              <ListRow key={c}>
                <div className="flex flex-col">
                  <span className="font-semibold">{words.roleCapability[c]}</span>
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

function RolesTable() {
  return (
    <Card>
      <Table>
        <thead>
          <tr>
            <th scope="col">Can</th>
            {STAFF_ROLES.map((r) => (
              <th key={r} scope="col">{words.staffRole[r]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Clients they see</th>
            {STAFF_ROLES.map((r) => (
              <td key={r}>{words.clientScope[ROLE_CLIENT_SCOPE[r]]}</td>
            ))}
          </tr>
          {ROLE_CAPABILITIES.map((c) => (
            <tr key={c}>
              <th scope="row">{words.roleCapability[c]}</th>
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
function Rules() {
  return (
    <section aria-labelledby="rules" className="flex flex-col gap-3">
      <h2 id="rules">Rules for every role</h2>
      <Card>
        <List>
          <ListRow>A person gets everything each of their roles allows. Roles are the same in every agency; only their names can change.</ListRow>
          <ListRow>Nobody can change their own roles. Ask another Owner or Operations manager.</ListRow>
          <ListRow>The agency always keeps at least one active Owner.</ListRow>
          <ListRow>Nobody approves their own visit. A BCBA who did a visit needs another BCBA or the Owner to approve it.</ListRow>
        </List>
      </Card>
    </section>
  );
}
