import type { Credential, CredentialState, StaffDetail } from "@tendline/contracts";
import { listPageWords, type Lang } from "@tendline/i18n";
import type { ActLine } from "@/components/act-list";
import { credentialState, credentialWhen } from "@/lib/staff";
import { staffTab } from "./tabs";

/** One credential of a person: a type their role must have, with what is on file for it, or one more they have. */
export interface CredentialRow {
  id: string;
  type: Credential["type"];
  credential: Credential | null;
  state: CredentialState;
  required: boolean;
}

const RANK: Record<CredentialState, number> = { missing: 0, expired: 1, expiring: 2, current: 3 };
/** One that never ends goes last. */
const ends = (r: CredentialRow) => r.credential?.expiresOn ?? "9999";

/** STAFF-02: what a person has and must have, what needs work first, then what ends first. */
export function credentialRows(person: StaffDetail): CredentialRow[] {
  const needed = new Set(person.required.map((r) => r.type.id));
  return [
    ...person.required.map((r): CredentialRow => ({ id: r.type.id, type: r.type, credential: r.credential, state: r.state, required: true })),
    ...person.history.filter((c) => c.latest && !needed.has(c.type.id)).map((c): CredentialRow => ({ id: c.id, type: c.type, credential: c, state: c.state, required: false })),
  ].sort((a, b) => RANK[a.state] - RANK[b.state] || ends(a).localeCompare(ends(b)));
}

/** D-161: the pill on a staff record: each required credential that is missing, has ended or ends soon. Nobody follows them once a person is inactive. */
export function staffTodo(person: StaffDetail, lang: Lang): ActLine[] {
  if (!person.active) return [];
  return credentialRows(person)
    .filter((r) => r.required && r.state !== "current")
    .map((r) => {
      const when = credentialWhen(r.state, r.credential?.daysLeft ?? null, lang);
      return {
        // Renewed, then due again: news again.
        key: `credential-${r.id}-${r.state}-${r.credential?.expiresOn ?? ""}`,
        label: r.type.name,
        text: [credentialState(r.state, lang).text, when].filter(Boolean).join(", "),
        act: listPageWords(lang).pill.showIt,
        href: staffTab(person.id, "credentials"),
      };
    });
}
