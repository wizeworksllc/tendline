import type { ComponentType, ReactNode } from "react";
import { AlertContent, AlertDescription, AlertTitle, Button, Card, CardBody, Heading, Step, Steps } from "@wizeworks/silicaui-react";
import type { WizardWords } from "@tendline/i18n";
import { ChevronLeft, CircleAlert, CircleCheck, Pencil } from "../../icons";
import { PageNote } from "../page-note/page-note";

/**
 * D-174: the parts of a step-by-step page, the same in every app. Only for a job whose steps go in order
 * (3 to 5 of them). Short ones open in the 460 px modal; long ones are a full page with the sidebar.
 * The page keeps which step is open; these parts only draw it.
 */

type LinkLike = ComponentType<{ href: string; className?: string; children: ReactNode }>;

/** A done step goes back by its address, or by a function where the steps live in one page's state. */
export type StepGo = { href: (i: number) => string; link: LinkLike } | { onGo: (i: number) => void };

/** The title, then "Step 2 of 4: Match columns". No Leave button: the sidebar and the breadcrumb leave. */
export function WizardTitle({ title, steps, at, words: w, size = "page" }: { title: string; steps: readonly string[]; at: number; words: WizardWords; size?: "page" | "modal" }) {
  return (
    <div className="flex flex-col gap-1">
      <Heading level={size === "page" ? 1 : 2} size={size === "page" ? 3 : 5}>{title}</Heading>
      <p className="text-secondary">{w.stepOf(at + 1, steps.length, steps[at] ?? "")}</p>
    </div>
  );
}

/**
 * Every step, named, in order. A done step has a tick and goes back; the current one is marked; a later one is
 * grey and does nothing. Three to five steps always fit: no scroll box (S02).
 */
export function WizardSteps({ steps, at, go, words: w, className = "" }: { steps: readonly string[]; at: number; go?: StepGo; words: WizardWords; className?: string }) {
  return (
    <Steps aria-label={w.steps} className={`w-full overflow-visible text-xs sm:text-sm ${className}`}>
      {steps.map((label, i) => {
        const done = i < at;
        const name = done && go ? (
          "href" in go ? (
            <go.link href={go.href(i)} className="link">{label}</go.link>
          ) : (
            <button type="button" className="link" onClick={() => go.onGo(i)}>{label}</button>
          )
        ) : (
          label
        );
        return (
          <Step key={label} {...(i <= at ? { color: "primary" as const } : {})} {...(done ? { "data-content": "✓" } : {})} aria-current={i === at ? "step" : undefined}>
            {name}
            {done && <span className="sr-only"> ({w.done})</span>}
          </Step>
        );
      })}
    </Steps>
  );
}

/** One step: its name and one line that says what to do, then the fields, then the buttons under a line. */
export function WizardCard({ title, lede, children, foot }: { title: string; lede?: ReactNode; children: ReactNode; foot: ReactNode }) {
  return (
    <Card className="overflow-clip">
      <CardBody className="gap-5">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5}>{title}</Heading>
          {lede && <p className="max-w-prose text-secondary">{lede}</p>}
        </div>
        {children}
      </CardBody>
      {foot}
    </Card>
  );
}

/**
 * Back at the left, with when the draft was saved; one primary button at the right that names the next step
 * ("Next: Check rows"), or on the last step what happens ("Import 42 individuals"). Next is never disabled:
 * pressing it checks the step. On a phone the two sit side by side, each half the width; with no Back, Next is the whole width.
 */
export function WizardFoot({ onBack, saved, next, words: w }: { onBack?: (() => void) | undefined; saved?: string | null | undefined; next: ReactNode; words: WizardWords }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-base-300 px-(--card-edge) py-3.5 max-sm:gap-3">
      <div className={`flex min-w-0 items-center gap-4 ${onBack ? "max-sm:flex-1" : "max-sm:hidden"}`}>
        {onBack && (
          <Button type="button" onClick={onBack} className="max-sm:flex-1">
            <ChevronLeft aria-hidden />
            {w.back}
          </Button>
        )}
        {saved && <span className="text-sm text-secondary max-sm:hidden">{w.saved(saved)}</span>}
      </div>
      <div className="flex max-sm:flex-1 max-sm:[&>*]:w-full">{next}</div>
    </div>
  );
}

/** What stops the step, at its top (D-158: a page note, never the dark pill). Each one is marked at its field too. */
export function WizardProblems({ count, children, words: w }: { count: number; children?: ReactNode; words: WizardWords }) {
  if (!count) return null;
  return (
    <PageNote color="error" role="alert" icon={<CircleAlert aria-hidden />}>
      <AlertContent>
        <AlertTitle>{w.fixes(count)}</AlertTitle>
        <AlertDescription>{children ?? w.fixesText}</AlertDescription>
      </AlertContent>
    </PageNote>
  );
}

export interface ReviewPart {
  title: string;
  /** The step this part was answered on. */
  step: number;
  rows: readonly (readonly [string, ReactNode])[];
}

/** The last step: every answer, by the step it was given on, with Change for each part. */
export function WizardReview({ parts, go, words: w }: { parts: readonly ReviewPart[]; go: StepGo; words: WizardWords }) {
  return (
    <div className="flex flex-col">
      {parts.map((p) => (
        <section key={p.title} className="flex flex-col gap-2.5 border-t border-base-300 py-4 first:border-t-0 first:pt-0">
          <div className="flex items-center justify-between gap-3">
            <Heading level={3} size={6}>{p.title}</Heading>
            {"href" in go ? (
              <go.link href={go.href(p.step)} className="btn btn-sm">
                <Pencil aria-hidden className="size-4" />
                {w.change}
                <span className="sr-only"> {p.title.toLowerCase()}</span>
              </go.link>
            ) : (
              <Button type="button" size="sm" onClick={() => go.onGo(p.step)} aria-label={w.changeWhat(p.title)}>
                <Pencil aria-hidden className="size-4" />
                {w.change}
              </Button>
            )}
          </div>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[14rem_1fr]">
            {p.rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-secondary">{k}</dt>
                <dd className="max-sm:mb-1">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/**
 * After the last step: what happened, with numbers, and one or two buttons for what comes next. Never only a toast.
 * `bare`: inside a frame that is already a card and has no heading of its own (the sign-in frame), so no card,
 * and the title is the page's heading.
 */
export function WizardDone({ title, text, actions, more, bare = false }: { title: string; text?: ReactNode; actions: ReactNode; more?: ReactNode; bare?: boolean }) {
  const body = (
    <>
      <span className="flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
        <CircleCheck aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1.5">
        <Heading level={bare ? 1 : 2} size={4}>{title}</Heading>
        {text && <p className="max-w-prose text-secondary">{text}</p>}
      </div>
      <div className="flex flex-wrap gap-3">{actions}</div>
      {more}
    </>
  );
  if (bare) return <div className="flex flex-col items-start gap-4">{body}</div>;
  return (
    <Card>
      <CardBody className="items-start gap-4">{body}</CardBody>
    </Card>
  );
}
