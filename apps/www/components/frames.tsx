// Pictures of Tendline's own screens, drawn with the same Silica parts the apps
// use. Every name in them is synthetic (do-not-do §6); every state is one the
// product really shows.
import { PageNote } from "@tendline/ui/page-note";
import { Avatar, Badge, Card, CardBody, CardTitle, List, ListColGrow, ListRow, MockupBrowser, MockupPhone, Progress } from "@wizeworks/silicaui-react";
import { VISIT_CHECKS, type VisitCheck } from "@tendline/contracts";
import { terms } from "@tendline/i18n";
import { ClipboardCheck, Clock, MapPin, PhoneCall, QrCode, type LucideIcon } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";

const words = terms("en");
export const CHECK_ICON: Record<VisitCheck, LucideIcon> = { card: QrCode, location: MapPin, time: Clock, authorization: ClipboardCheck };

export type CheckResult = "passed" | "failed" | "missing";
/** Passed: soft green. Failed: solid red, the one that should catch the eye. Missing: a dashed outline. */
const RESULT = { passed: { color: "success", variant: "soft" }, failed: { color: "error", variant: "solid" }, missing: { color: undefined, variant: "dash" } } as const;

/** VISIT-04: the four checks on a visit, each an icon with its result in its colour and in words for screen readers. */
export function CheckStrip({ results, note }: { results: Partial<Record<VisitCheck, CheckResult>>; note?: { text: string; tone: "error" | "muted" } }) {
  const said = VISIT_CHECKS.map((c) => `${words.visitCheck[c]} ${results[c] ?? "passed"}`).join("; ");
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span role="img" aria-label={`Checks: ${said}`} className="flex gap-1">
        {VISIT_CHECKS.map((c) => {
          const Icon = CHECK_ICON[c];
          const r = RESULT[results[c] ?? "passed"];
          return (
            <Badge key={c} color={r.color} variant={r.variant} size="sm" className="size-6 justify-center rounded-field p-0">
              <Icon aria-hidden className="size-3.5" />
            </Badge>
          );
        })}
      </span>
      {note && <span className={`text-sm font-semibold ${note.tone === "error" ? "text-error" : "text-secondary"}`}>{note.text}</span>}
    </span>
  );
}

type Approval = { initials: string; consultant: string; results: Partial<Record<VisitCheck, CheckResult>>; note?: { text: string; tone: "error" | "muted" }; approved?: boolean };

const APPROVALS: Approval[] = [
  { initials: "A.S.", consultant: "Daniela Ortiz", results: { location: "failed" }, note: { text: "380 m away", tone: "error" } },
  { initials: "B.N.", consultant: "Priya Natarajan", results: { card: "missing" }, note: { text: "Manual check-in", tone: "muted" } },
  { initials: "E.W.", consultant: "Keisha Long", results: {}, approved: true },
];

/** APPR-01, APPR-02: the supervisor's queue, each visit saying which check failed. */
export function ApprovalsCard({ rows = APPROVALS, title = "Approvals" }: { rows?: Approval[]; title?: string }) {
  return (
    <Card className="border border-base-300 bg-base-100">
      <CardBody className="gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <CardTitle>{title}</CardTitle>
          <span className="text-sm text-secondary">Tuesday, March 2</span>
        </div>
        <List>
          {rows.map((r) => (
            <ListRow key={r.initials} className="items-center">
              <span className="w-10 font-semibold">{r.initials}</span>
              <ListColGrow className="flex min-w-0 flex-col items-start gap-1">
                <span className="text-sm text-secondary">{r.consultant}</span>
                <CheckStrip results={r.results} note={r.note} />
                <span className="sm:hidden">{r.approved ? <StateLabel text="Auto-approved" tone="ok" /> : <span className="text-sm font-semibold text-primary">Review</span>}</span>
              </ListColGrow>
              <span className="hidden sm:inline">{r.approved ? <StateLabel text="Auto-approved" tone="ok" /> : <span className="text-sm font-semibold text-primary">Review</span>}</span>
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

/** AUTH-03: units used against the authorization, and where the current pace lands. */
export function PaceBars() {
  return (
    <Card className="bg-base-100">
      <CardBody className="gap-6">
        <Pace used={38.5} of={60} text="On pace" note="About 51 by Mar 12" tone="ok" label="Authorization for A.S., February 1 to March 12" />
        <Pace used={52} of={60} text="Runs short" note="Out about Mar 9" tone="warning" label="Authorization for J.R., February 1 to March 12" />
      </CardBody>
    </Card>
  );
}

function Pace({ used, of, text, note, tone, label }: { used: number; of: number; text: string; note: string; tone: "ok" | "warning"; label: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span>
          <span className="text-xl font-semibold tabular-nums">{used}</span>
          <span className="text-secondary"> of {of} units</span>
        </span>
        <StateLabel text={text} tone={tone} />
      </div>
      <Progress value={used} max={of} color={tone === "ok" ? "primary" : "warning"} aria-label={`${label}: ${used} of ${of} units used. ${text}: ${note}.`} />
      <div className="flex justify-between gap-4 text-sm text-secondary tabular-nums">
        <span>Feb 1</span>
        <span className="text-base-content">{note}</span>
        <span>Mar 12</span>
      </div>
    </div>
  );
}

const PLAN_STEPS = [
  { title: "Lower demands", text: "Pause the task. Offer two choices." },
  { title: "Give space", text: "Step back about 6 feet." },
  { title: "Offer the calm-down area", text: "The beanbag in his room." },
];

/** CRISIS-02, CRISIS-03: a call being logged, with the client's own signed steps beside it. */
export function CrisisCall({ current = 1 }: { current?: number }) {
  return (
    <Card className="overflow-hidden bg-base-100">
      <div data-theme="tendline-graphite" className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-base-200 px-5 py-3 text-base-content">
        <span className="flex items-center gap-2 font-semibold"><PhoneCall aria-hidden className="size-4 text-accent" />Crisis call</span>
        <span className="font-mono">04:12</span>
        <span className="text-sm text-secondary">For A.S., the guardian calling</span>
      </div>
      <CardBody className="gap-2" data-theme="tendline">
        <span className="text-sm text-secondary">Signed crisis plan, version 3</span>
        <List>
          {PLAN_STEPS.map((s, i) => (
            <ListRow key={s.title} className={i === current ? "bg-primary/10" : undefined} aria-current={i === current ? "step" : undefined}>
              <span className={`font-mono text-xl ${i === current ? "text-primary" : "text-secondary"}`}>{i + 1}</span>
              <ListColGrow className="flex flex-col">
                <span className="text-lg font-semibold">{s.title}</span>
                <span className="text-secondary">{s.text}</span>
              </ListColGrow>
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

export type Showcase = { theme: "showcase-one" | "showcase-two" | "showcase-three"; name: string; mark: string; lang: "en" | "es"; role: string };

export const SHOWCASES: Showcase[] = [
  { theme: "showcase-one", name: "Agency One", mark: "A1", lang: "en", role: "your behavior consultant" },
  { theme: "showcase-two", name: "Agency Two", mark: "A2", lang: "es", role: "su consultora de conducta" },
  { theme: "showcase-three", name: "Agency Three", mark: "A3", lang: "en", role: "your behavior technician" },
];

/** TEN-03, TEN-04: one screen as three made-up agencies see it: their colour, their mark, their words. */
export function AgencyPreview({ agency }: { agency: Showcase }) {
  const es = agency.lang === "es";
  return (
    <div data-theme={agency.theme} lang={agency.lang} className="min-w-0 flex-1 basis-72">
      <Card className="bg-base-100">
        <div className="flex items-center gap-2.5 border-b border-base-300 px-4 py-3">
          <Avatar color="primary" size="sm" shape="rounded" alt={agency.name}>{agency.mark}</Avatar>
          <span className="font-semibold">{agency.name}</span>
          <span className="ml-auto text-sm text-secondary">{es ? "Español" : "English"}</span>
        </div>
        <CardBody className="gap-3 bg-base-200">
          <span className="font-semibold">{es ? "Hoy" : "Today"}</span>
          <span className="text-sm text-secondary">{es ? "4 visitas, 1 nota por terminar" : "4 visits, 1 note to finish"}</span>
          <Card className="bg-base-100"><CardBody className="p-3 text-sm">{es ? `Siguiente: A.S. con ${agency.role}` : `Next: A.S. with ${agency.role}`}</CardBody></Card>
          <span className="btn btn-primary btn-sm self-start">{es ? "Registrar llegada" : "Check in"}</span>
          <span className="text-sm text-secondary">{es ? "Con tecnología de Tendline" : "Powered by Tendline"}</span>
        </CardBody>
      </Card>
    </div>
  );
}

export type RecordRow = { title: string; detail: string; state?: { text: string; tone: Tone } };

/** A short list of records as the staff app lists them: what it is, one line about it, and its state. */
export function RecordCard({ title, aside, rows }: { title: string; aside?: string; rows: RecordRow[] }) {
  return (
    <Card className="bg-base-100">
      <CardBody className="gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <CardTitle>{title}</CardTitle>
          {aside && <span className="text-sm text-secondary">{aside}</span>}
        </div>
        <List>
          {rows.map((r) => (
            <ListRow key={r.title} className="items-center">
              <ListColGrow className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">{r.title}</span>
                <span className="text-sm text-secondary">{r.detail}</span>
                {r.state && <span className="mt-1 sm:hidden"><StateLabel text={r.state.text} tone={r.state.tone} /></span>}
              </ListColGrow>
              {r.state && <span className="hidden sm:inline-flex"><StateLabel text={r.state.text} tone={r.state.tone} /></span>}
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

/** VISIT-04: one visit that passed every check. */
export function VisitResult() {
  return (
    <Card className="bg-base-100">
      <CardBody className="gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <CardTitle>A.S., crisis visit</CardTitle>
          <span className="font-mono text-sm text-secondary">8:04 to 9:16</span>
        </div>
        <CheckStrip results={{}} />
        <StateLabel text="Auto-approved" tone="ok" />
        <span className="text-sm text-secondary">Code scanned, location matched, on time, within the authorization. Visit submitted.</span>
      </CardBody>
    </Card>
  );
}

/** The staff app's approvals, in a browser window. */
export function StaffWindow() {
  return (
    <MockupBrowser url="app.agency.example/approvals" className="border border-base-300 bg-base-200">
      <div className="bg-base-200 p-4 sm:p-6">
        <ApprovalsCard />
      </div>
    </MockupBrowser>
  );
}

/** VISIT-01: the consultant's day on a phone. */
export function ConsultantPhone() {
  return (
    <div className="flex justify-center">
      <MockupPhone>
        <div className="flex min-h-[26rem] flex-col gap-3 bg-base-200 p-4 pt-10 text-sm">
          <span className="text-base font-semibold">Tuesday, March 2</span>
          <Card className="border-primary bg-base-100">
            <CardBody className="gap-1.5 p-3">
              <span className="font-semibold text-primary">Next, 8:00 AM</span>
              <span className="text-base font-semibold">Adrian S.</span>
              <span className="text-secondary">Crisis visit, 2.4 miles</span>
              <span className="btn btn-primary btn-sm btn-block mt-1">Check in</span>
            </CardBody>
          </Card>
          <PageNote color="warning" role="note">Read and confirm: new mileage rate</PageNote>
          <List>
            <ListRow><span className="font-mono">10:30</span><ListColGrow>J.R. at school</ListColGrow></ListRow>
            <ListRow><span className="font-mono">1:00</span><ListColGrow>L.M. at home</ListColGrow></ListRow>
          </List>
        </div>
      </MockupPhone>
    </div>
  );
}

/** PORTAL-02 to PORTAL-04: a family's home screen on a phone. */
export function PortalPhone() {
  return (
    <div className="flex justify-center">
      <MockupPhone>
        <div className="flex min-h-[26rem] flex-col gap-3 bg-base-200 p-4 pt-10 text-sm">
          <span className="text-base font-semibold">Mateo’s plans and visits</span>
          <span className="btn btn-primary btn-block">Call crisis line</span>
          <PageNote color="warning" role="note">Sign the updated crisis plan</PageNote>
          <Card className="bg-base-100"><CardBody className="gap-0.5 p-3"><span className="font-semibold">Next visit</span><span className="text-secondary">Wednesday, 8:00 AM</span></CardBody></Card>
          <Card className="bg-base-100">
            <CardBody className="gap-2 p-3">
              <span className="font-semibold">Parent training</span>
              <Progress value={2} max={4} color="primary" size="xs" aria-label="Parent training: 2 of 4 lessons done" />
              <span className="text-secondary">2 of 4 lessons</span>
            </CardBody>
          </Card>
        </div>
      </MockupPhone>
    </div>
  );
}

/** REF-01: the referral form on an agency's website, in a browser window. A picture: nothing in it can be typed in. */
export function ReferralWindow() {
  return (
    <MockupBrowser url="agency.example/referral" className="border border-base-300 bg-base-200">
      <div className="flex flex-col gap-3 bg-base-100 p-5 text-sm sm:p-6" aria-hidden>
        <span className="text-base font-semibold">Make a referral</span>
        {["Your name", "Regional Center", "The person you’re referring"].map((label) => (
          <span key={label} className="flex flex-col gap-1">
            <span className="font-semibold">{label}</span>
            <span className="input input-sm w-full" />
          </span>
        ))}
        <span className="btn btn-primary btn-sm self-start">Send referral</span>
        <span className="text-secondary">Encrypted. We reply within one business day.</span>
      </div>
    </MockupBrowser>
  );
}
