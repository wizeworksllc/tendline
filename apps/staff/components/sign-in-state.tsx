import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { words } from "@/lib/words";

/** PLAT-01: whether this person can sign in yet, and whether two-step sign-in is on. */
export function SignInState({ person }: { person: StaffSummary }) {
  const label = words.signInState[person.signIn];
  if (person.signIn === "none") return <StateLabel text={label} tone="muted" />;
  if (person.signIn === "invited") {
    return (
      <div className="flex flex-col items-start gap-1">
        <StateLabel text={label} tone="muted" />
        <span className="text-sm text-secondary">Has not set a password yet</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel text={label} tone="ok" />
      <span className="text-sm text-secondary">{person.twoStep ? "Two-step sign-in on" : "Turns on two-step sign-in at next sign-in"}</span>
    </div>
  );
}
