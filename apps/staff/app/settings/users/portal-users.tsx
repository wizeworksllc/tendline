import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { PortalUser } from "@tendline/contracts";
import { Users } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { clientInitials } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { LastActive } from "@/components/last-active";
import { PersonAvatar } from "@/components/person-avatar";
import { RowShown } from "@tendline/ui/list-rows";
import { ListRows, SortHead } from "@/components/list-parts";
import { USER_SORT_START, portalColumns, type PortalSort } from "./sorts";
import { userText } from "./user-cards";

/**
 * PORTAL-01: everyone who can sign in to the family portal, once each, with
 * the clients they are a contact for as initials. Invites and turning access
 * off happen on the client's Contacts tab, where the contact is, so each
 * client links there. D-131: the search above filters the rows in the browser,
 * and each row shows the person's initials (the portal keeps no photo of them).
 */
export async function PortalUsersTable({ people }: { people: PortalUser[] }) {
  const { t, terms } = await getWords();
  const w = t.settings.users.portal;
  const columns = portalColumns(t);
  const head = (key: PortalSort, className?: string) => <SortHead column={columns[key]} start={USER_SORT_START} {...(className ? { className } : {})} />;
  const kind = (p: PortalUser) => (p.clients.every((c) => c.relationship === "facility") ? w.facility : w.family);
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
    <>
      <ListRows
        rows={people.map((p) => ({ id: p.userId, text: userText({ name: p.name, email: p.email ?? "" }) }))}
        empty={
          <Card>
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={t.settings.users.noMatch} description={t.settings.users.noMatchText} />
            </CardBody>
          </Card>
        }
      >
      <Card>
        <Table size="sm" stack="2xl">
          <thead>
            <tr>
              {head("name")}
              <th scope="col" className="hidden @2xl:table-cell">{w.kind}</th>
              <th scope="col">{w.contactFor}</th>
              {head("language", "hidden @4xl:table-cell")}
              <th scope="col">{t.settings.users.signIn}</th>
              {head("active")}
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <RowShown key={p.userId} id={p.userId}>
              <tr>
                <th scope="row" className="font-normal">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <span className="font-semibold">{p.name}</span>
                      {p.email && <div className="text-secondary">{p.email}</div>}
                      {/* A phone: the kind and the language join the muted line, not columns of their own. */}
                      <div className="text-sm text-secondary @2xl:hidden">{[kind(p), terms.language[p.language]].join(" · ")}</div>
                    </div>
                  </div>
                </th>
                <td className="hidden @2xl:table-cell">{kind(p)}</td>
                <td data-label={w.contactFor}>
                  <ul className="flex flex-col gap-0.5">
                    {p.clients.map((c) => (
                      <li key={c.id}>
                        <Link href={`/individuals/${c.id}/contacts`} className="link link-hover" aria-label={w.contactsOf(clientInitials(c))}>
                          {clientInitials(c)}
                        </Link>
                        <span className="text-secondary">, {terms.contactRelationship[c.relationship].toLocaleLowerCase()}</span>
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="hidden @4xl:table-cell">{terms.language[p.language]}</td>
                <td>
                  <div className="flex flex-col items-start gap-1">
                    <StateLabel text={p.lastActive ? w.signedIn : w.invited} tone={p.lastActive ? "ok" : "muted"} />
                    <span className="text-sm text-secondary">{p.lastActive ? w.codeByEmail : w.notSignedIn}</span>
                  </div>
                </td>
                <td data-label={t.settings.users.lastActive}>
                  <LastActive at={p.lastActive} />
                </td>
              </tr>
              </RowShown>
            ))}
          </tbody>
        </Table>
      </Card>
      </ListRows>
    </>
  );
}
