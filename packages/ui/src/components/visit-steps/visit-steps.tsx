import type { VisitStepState } from "@tendline/domain";
import type { Terms } from "@tendline/i18n";
import { Check } from "../../icons";

/**
 * D-169, VISIT-35: where one visit stands, from booked to billed: a tick for each step done, a ring on the next one, amber
 * when someone has to act on it. The step it stands on is bold. The words say it too, so colour never says it alone.
 */
export function VisitSteps({ steps, terms: t }: { steps: VisitStepState[]; terms: Pick<Terms, "visitStep" | "visitStepState" | "visitStepLine"> }) {
  if (!steps.length) return null;
  return (
    // Six names side by side on a phone: the line takes the page's edges too, so two of them never touch.
    <ol aria-label={t.visitStepLine} className="isolate grid auto-cols-fr grid-flow-col text-center text-xs max-sm:-mx-4 max-sm:tracking-tight">
      {steps.map((s, i) => (
        <li key={s.step} aria-current={s.here ? "step" : undefined} className="relative flex min-w-0 flex-col items-center gap-1.5">
          {/* The line from the step before; it is filled as far as the visit has come. */}
          {i > 0 && <span aria-hidden className={`absolute top-2.5 right-1/2 left-[-50%] h-0.5 -translate-y-1/2 ${s.state === "done" ? "bg-primary" : "bg-base-300"}`} />}
          <span
            aria-hidden
            className={`relative z-1 grid size-5 place-items-center rounded-full ${
              s.state === "done" ? "bg-primary text-primary-content" : s.state === "next" ? `border-2 bg-base-100 ${s.attention ? "border-warning text-warning" : "border-primary text-primary"}` : "border-2 border-base-300 bg-base-100"
            }`}
          >
            {s.state === "done" ? <Check className="size-3" /> : s.state === "next" ? <span className="size-1.5 rounded-full bg-current" /> : null}
          </span>
          <span className={`px-0.5 ${s.here ? "font-semibold" : s.state === "done" ? "" : "text-secondary"}`}>
            {t.visitStep[s.step]}
            <span className="sr-only">, {t.visitStepState[s.state]}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
