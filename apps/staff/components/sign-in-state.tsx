"use client";

import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { useWords } from "./lang";

/**
 * PLAT-01: whether this person can sign in yet, and whether two-step sign-in is on.
 * badgeOnly, for a table row: the badge alone, its note in the badge's tooltip and
 * read with it; the staff record shows the note in full. atEnd: against the end of its line, as the values there.
 */
export function SignInState({ person, badgeOnly, atEnd }: { person: StaffSummary; badgeOnly?: boolean; atEnd?: boolean }) {
  const { t, terms } = useWords();
  const label = terms.signInState[person.signIn];
  if (badgeOnly) {
    const switchedOff = !person.active && person.signIn !== "none";
    const note = switchedOff || person.signIn === "none" ? null : person.signIn === "invited" ? t.shared.signIn.noPassword : person.twoStep ? t.shared.signIn.twoStepOn : t.shared.signIn.twoStepNext;
    const tone = switchedOff || person.signIn !== "ready" ? "muted" : "ok";
    return (
      <span title={note ?? undefined} className="inline-flex">
        <StateLabel text={switchedOff ? t.shared.signIn.switchedOff : label} tone={tone} />
        {note && <span className="sr-only">{`, ${note}`}</span>}
      </span>
    );
  }
  // PLAT-01: a deactivated person's password and two-step stay, but they can't sign in.
  if (!person.active && person.signIn !== "none") return <StateLabel text={t.shared.signIn.switchedOff} tone="muted" />;
  if (person.signIn === "none") return <StateLabel text={label} tone="muted" />;
  if (person.signIn === "invited") {
    return (
      <div className={`flex flex-col gap-1 ${atEnd ? "items-end text-end" : "items-start"}`}>
        <StateLabel text={label} tone="muted" />
        <span className="text-sm text-secondary">{t.shared.signIn.noPassword}</span>
      </div>
    );
  }
  return (
    <div className={`flex flex-col gap-1 ${atEnd ? "items-end text-end" : "items-start"}`}>
      <StateLabel text={label} tone="ok" />
      <span className="text-sm text-secondary">{person.twoStep ? t.shared.signIn.twoStepOn : t.shared.signIn.twoStepNext}</span>
    </div>
  );
}
