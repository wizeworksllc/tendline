"use client";

import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { useWords } from "./lang";

/** PLAT-01: whether this person can sign in yet, and whether two-step sign-in is on. */
export function SignInState({ person }: { person: StaffSummary }) {
  const { t, terms } = useWords();
  const label = terms.signInState[person.signIn];
  // PLAT-01: a deactivated person's password and two-step stay, but they can't sign in.
  if (!person.active && person.signIn !== "none") return <StateLabel text={t.shared.signIn.switchedOff} tone="muted" />;
  if (person.signIn === "none") return <StateLabel text={label} tone="muted" />;
  if (person.signIn === "invited") {
    return (
      <div className="flex flex-col items-start gap-1">
        <StateLabel text={label} tone="muted" />
        <span className="text-sm text-secondary">{t.shared.signIn.noPassword}</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel text={label} tone="ok" />
      <span className="text-sm text-secondary">{person.twoStep ? t.shared.signIn.twoStepOn : t.shared.signIn.twoStepNext}</span>
    </div>
  );
}
