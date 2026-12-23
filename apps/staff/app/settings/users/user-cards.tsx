import Link from "next/link";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import { clientScopeOf, type StaffSummary } from "@tendline/contracts";
import { LastActive } from "@/components/last-active";
import { PersonAvatar } from "@/components/person-avatar";
import { RowMatch } from "@/components/row-search";
import { SignInState } from "@/components/sign-in-state";
import { getWords } from "@/lib/lang";
import { InviteDialog, RolesDialog } from "./dialogs";

/** What the search on Settings › Users reads: the name and the email. */
export const userText = (p: Pick<StaffSummary, "name" | "email">) => `${p.name} ${p.email}`;

/**
 * PLAT-01, D-131: the staff accounts as cards, with what a row holds in the same order: the photo or
 * initials, the name and email, the roles and whose individuals they see, the sign-in badge and the last
 * activity, then Invite and Change roles. D-64: the name's link covers the card; the buttons sit on top of it.
 * Three across with room, two on a tablet, one on a phone.
 */
export async function UserCards({ people }: { people: StaffSummary[] }) {
  const { t, terms } = await getWords();
  const w = t.settings.users;
  return (
    <div className="@container">
      <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {people.map((p) => {
          const roles = p.roles.map((r) => terms.staffRole[r]).join(", ");
          return (
            <RowMatch key={p.id} text={userText(p)}>
              <li className="flex">
                <Card className="row-link-host w-full">
                  <CardBody className="gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={p.name} photoId={p.photoId} size="lg" label={false} className="flex-none" />
                      <div className="min-w-0">
                        <Link href={`/staff/${p.id}`} className="row-link block truncate font-semibold">{p.name}</Link>
                        <div className="truncate text-sm text-secondary" title={p.email}>{p.email}</div>
                      </div>
                    </div>
                    <dl className="flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-secondary">{w.roles}</dt>
                        <dd className="flex min-w-0 flex-col items-end">
                          <span className="max-w-full truncate" title={roles}>{roles}</span>
                          <span className="max-w-full truncate text-secondary">{w.sees(terms.clientScopeShort[clientScopeOf(p.roles)])}</span>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-secondary">{w.signIn}</dt>
                        <dd>
                          <SignInState person={p} badgeOnly />
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-secondary">{w.lastActive}</dt>
                        <dd>
                          <LastActive at={p.lastActive} />
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-auto flex justify-end">
                      <div className="row-link-over flex gap-2">
                        {p.signIn !== "ready" && <InviteDialog person={p} />}
                        <RolesDialog person={p} />
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </li>
            </RowMatch>
          );
        })}
      </ul>
    </div>
  );
}
