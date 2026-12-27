import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { listSort, sortRows, ROLE_ACCESS, ROLE_CAPABILITIES, ROLE_CLIENT_SCOPE, STAFF_ROLES, USERS_SHOWS, clientScopeOf, type RoleAccess, type StaffRole, type StaffSummary } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import { IndexFilters, IndexViews, ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { RangeSelect } from "@/components/range-select";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPeople, getPortalUsers } from "./data";
import { LastActive } from "@/components/last-active";
import { PortalUsersTable } from "./portal-users";
import { InviteDialog, RolesDialog } from "./dialogs";
import { SignInState } from "@/components/sign-in-state";
import { PORTAL_SORTS, USER_SORTS, USER_SORT_START, portalColumns, userColumns, type UserSort } from "./sorts";
import { UserCards, userText } from "./user-cards";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.users.label };
}

const BASE = "/settings/users";

/**
 * PLAT-01, PORTAL-01: who has a staff account, who can sign in to the portal, and what each role can do.
 * D-131, D-159, the index page standard: the bar says which list shows (people, portal users or the roles), finds a
 * person in the browser (no name goes in the address) and narrows the people to one role.
 */
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ show?: string; view?: string; role?: string; sort?: string }> }) {
  const query = await searchParams;
  // Before D-131 the address said ?view=roles or ?view=portal; an old link still opens the same list.
  if (query.view === "roles" || query.view === "portal") redirect(`${BASE}?show=${query.view}`);
  const show = USERS_SHOWS.find((s) => s === query.show) ?? "people";
  const cards = show === "people" && query.view === "cards";
  const role = STAFF_ROLES.find((r) => r === query.role) ?? null;
  const [people, portalUsers, can, { t, terms }] = await Promise.all([getPeople(), getPortalUsers(), rights(), getWords()]);
  const w = t.settings.users;
  // Only the people have cards.
  const href = (view?: string) => {
    const p = new URLSearchParams(Object.entries({ view, role: role ?? undefined, sort: query.sort }).filter(([, v]) => v) as [string, string][]);
    return `${BASE}${p.size ? `?${p}` : ""}`;
  };
  const names = { people: w.people, portal: w.portal.tab, roles: w.roles };
  const seen = sortRows(role ? people.items.filter((p) => p.roles.includes(role)) : people.items, listSort(query.sort, USER_SORTS, USER_SORT_START), { name: (p) => p.name, active: (p) => p.lastActive });
  const portal = sortRows(portalUsers.items, listSort(query.sort, PORTAL_SORTS, USER_SORT_START), { name: (p) => p.name, language: (p) => terms.language[p.language], active: (p) => p.lastActive });

  return (
    <SettingsPage title={t.shared.settingsNav.pages.users.label} description={w.lede} actions={can.staff ? <Link href="/staff/new?from=users" className="btn btn-primary">{t.visits.staff.add}</Link> : undefined}>
      <Around list={show !== "roles"}>
        <section aria-label={names[show]} className="flex flex-col gap-3">
          {show === "portal" && <p className="max-w-prose text-secondary">{w.portal.lede}</p>}
          <IndexList
            cards={cards || show === "roles"}
            toolbar={
              <IndexFilters
                {...(show === "roles" ? { find: "findFilter" as const } : {})}
                filters={[
                  { key: "show", label: w.show, icon: "show", start: "people", menu: true, resets: ["role", "sort", "view"], options: USERS_SHOWS.map((s) => ({ value: s, label: names[s], ...(s === "roles" ? {} : { count: s === "people" ? people.counts.active : portalUsers.items.length }) })) },
                  ...(show === "people" ? [{ key: "role", label: w.role, icon: "kind" as const, options: [{ value: "", label: w.allRoles }, ...STAFF_ROLES.map((r) => ({ value: r, label: terms.staffRole[r], count: people.items.filter((p) => p.roles.includes(r)).length }))] }] : []),
                ]}
                {...(show === "roles" ? {} : { sorts: { columns: Object.values(show === "people" ? userColumns(t) : portalColumns(t)), start: USER_SORT_START } })}
              >
                {show === "people" && people.items.length > 0 && <IndexViews cards={cards} tableHref={href()} cardsHref={href("cards")} />}
              </IndexFilters>
            }
          >
            {show === "roles" ? <Roles role={role ?? "owner"} /> : show === "portal" ? <PortalUsersTable people={portal} /> : <PeopleList people={seen} cards={cards} />}
          </IndexList>
          {show === "people" && people.items.length > 0 && people.counts.inactive > 0 && (
            <p className="text-secondary">
              {w.inactive(people.counts.inactive)}{" "}
              <Link href="/staff?status=inactive" className="link link-primary">{w.seeInactive}</Link>
            </p>
          )}
        </section>
      </Around>
      {show === "portal" && portalUsers.items.length > 0 && <p className="max-w-prose text-secondary">{w.portal.manage}</p>}
      {show === "roles" && <Rules />}
    </SettingsPage>
  );
}

/** The words typed find a person; the roles are no list of people. */
const Around = ({ list, children }: { list: boolean; children: React.ReactNode }) => (list ? <ListSearch>{children}</ListSearch> : children);

/** The staff accounts as a table or as cards, and the search's empty state. The link to inactive staff sits under the card. */
async function PeopleList({ people, cards }: { people: StaffSummary[]; cards: boolean }) {
  const { t, terms } = await getWords();
  const w = t.settings.users;
  if (!people.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={<Users aria-hidden />} title={w.none} description={w.noneText} />
        </CardBody>
      </Card>
    );
  }
  return (
      <ListRows
        rows={people.map((p) => ({ id: p.id, text: `${userText(p)} ${p.roles.map((r) => terms.staffRole[r]).join(" ")}` }))}
        empty={
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.noMatch} description={w.noMatchText} />
            </CardBody>
          </Card>
        }
      >
        {cards ? <UserCards people={people} /> : <PeopleTable people={people} />}
      </ListRows>
  );
}

async function PeopleTable({ people }: { people: StaffSummary[] }) {
  const { t, terms } = await getWords();
  const w = t.settings.users;
  const columns = userColumns(t);
  const head = (key: UserSort, className?: string) => <SortHead column={columns[key]} start={USER_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card>
      {/*
        Compact like Approvals: every row is two short lines at most, and no header wraps. The whole row opens
        the staff record (D-64); Invite and Change roles sit on top of it. The sign-in badge carries its
        two-step note as a tooltip (the record shows it in full), and the last activity goes under it until it has a column.
        PLAT-12, D-131: the person's photo or initials beside their name.
      */}
      <Table size="sm" stack="2xl">
        <thead>
          <tr>
            {head("name")}
            <th scope="col">{w.roles}</th>
            <th scope="col">{w.signIn}</th>
            {head("active", "hidden @4xl:table-cell")}
            <th scope="col">
              <span className="sr-only">{t.settings.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <RowShown key={p.id} id={p.id}>
              <tr className="row-link-host">
                <th scope="row" className="max-w-72 font-normal">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={p.name} photoId={p.photoId} size="sm" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <Link href={`/staff/${p.id}`} className="row-link block truncate font-semibold">{p.name}</Link>
                      <div className="truncate text-sm text-secondary" title={p.email}>{p.email}</div>
                    </div>
                  </div>
                </th>
                <td className="max-w-60">
                  {/* One line each; a long list is whole in the tooltip and on the staff record. */}
                  <div className="truncate" title={p.roles.map((r) => terms.staffRole[r]).join(", ")}>{p.roles.map((r) => terms.staffRole[r]).join(", ")}</div>
                  <div className="truncate text-sm text-secondary">{w.sees(terms.clientScopeShort[clientScopeOf(p.roles)])}</div>
                </td>
                <td>
                  <SignInState person={p} badgeOnly />
                  <div className="whitespace-nowrap text-sm text-secondary @4xl:hidden">{w.lastActive}: <LastActive at={p.lastActive} /></div>
                </td>
                <td className="hidden whitespace-nowrap @4xl:table-cell"><LastActive at={p.lastActive} /></td>
                <td className="whitespace-nowrap text-right">
                  <div className="row-link-over flex justify-end gap-2">
                    {p.signIn !== "ready" && <InviteDialog person={p} />}
                    <RolesDialog person={p} />
                  </div>
                </td>
              </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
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
