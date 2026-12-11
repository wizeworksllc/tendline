import Link from "next/link";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Badge,
  Card,
  CardBody,
  Heading,
  Timeline,
  TimelineEnd,
  TimelineItem,
  TimelineMiddle,
  TimelineStart,
} from "@wizeworks/silicaui-react";
import { REFERRAL_FINAL, type ReferralDetail, type StaffMember } from "@tendline/contracts";
import { AlertTriangle, ChevronLeft, Clock, FileText } from "@tendline/ui/icons";
import { received } from "@/lib/crisis";
import { ageOn, fileSize, formatDay } from "@/lib/format";
import { clockState, dueText } from "@/lib/referrals";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";
import { AcceptDialog, MoveDialog } from "./dialogs";
import { MaskedUci } from "@/components/masked-uci";
import { ReferralClock, ReferralStatusBadge } from "./referrals-table";

/**
 * REF-04 to REF-07: one referral beside the queue, with what is needed to
 * answer it: who it is for, why, the coordinator, the clock and the history.
 */
export async function ReferralPanel({ referral: r, bcbas, today, back }: { referral: ReferralDetail; bcbas: StaffMember[]; today: string; back: string }) {
  const { lang } = await getWords();
  const name = `${r.firstName} ${r.lastName}`;
  const open = !REFERRAL_FINAL.includes(r.status);
  const clock = clockState(r, lang);
  const age = ageOn(r.dob, today);
  return (
    <Card>
      <CardBody className="flex flex-col gap-5">
        <Link href={back} scroll={false} className="link link-hover flex items-center gap-1 text-sm text-secondary xl:hidden">
          <ChevronLeft aria-hidden className="size-4" />
          Back to the list
        </Link>
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id="referral-title">{name}</h2>
            <span className="text-sm text-secondary">
              {words.serviceLong[r.service]} referral · <span className="font-mono">{r.reference}</span>
            </span>
          </div>
          <ReferralStatusBadge status={r.status} />
        </header>

        {r.status === "new" && (
          <Alert color={clock.tone === "overdue" ? "error" : clock.tone === "soon" ? "warning" : "info"} variant="soft">
            {clock.tone === "running" ? <Clock aria-hidden /> : <AlertTriangle aria-hidden />}
            <AlertContent>
              <AlertTitle>{clock.tone === "overdue" ? clock.text : `Respond by ${dueText(r.respondBy, today, lang)}`}</AlertTitle>
              <AlertDescription>
                {clock.tone === "overdue" ? `It was due ${dueText(r.respondBy, today, lang)}. ` : ""}
                Contacting the coordinator stops the clock. Weekends and the agency's holidays do not count.
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {r.reviewAge !== null && open && (
          <Alert color="warning" variant="soft">
            <AlertTriangle aria-hidden />
            <AlertContent>
              <AlertTitle>Case-by-case review</AlertTitle>
              <AlertDescription>
                {r.firstName} is {age}. The agency takes {words.serviceLong[r.service].toLowerCase()} clients from age {r.reviewAge}, so decide with the clinical team before accepting.
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {r.existingClient && open && (
          <Alert variant="soft">
            <AlertContent>
              <AlertTitle>Already a client</AlertTitle>
              <AlertDescription>
                <Link href={`/clients/${r.existingClient.id}`} className="link font-semibold">
                  {r.existingClient.firstName} {r.existingClient.lastName}
                </Link>{" "}
                has the same UCI. Accepting adds this service to their record instead of making a new one.
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {r.clientId && (
          <Link href={`/clients/${r.clientId}`} className="btn self-start">Open the client record</Link>
        )}

        <dl className="grid gap-x-4 gap-y-0.5 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-y-2.5 [&>dd]:max-sm:mb-2.5 [&>dt]:max-sm:text-sm">
          <dt className="text-secondary">Received</dt>
          <dd>{received(r.receivedAt, today, lang)}, by {words.referralSource[r.source].toLowerCase()}</dd>
          {r.respondedAt && (
            <>
              <dt className="text-secondary">First response</dt>
              <dd><ReferralClock r={r} /></dd>
            </>
          )}
          {r.urgency && (
            <>
              <dt className="text-secondary">How soon</dt>
              <dd>{words.referralUrgency[r.urgency]}</dd>
            </>
          )}
          <dt className="text-secondary">Regional Center</dt>
          <dd>{r.regionalCenter.name}</dd>
          <dt className="text-secondary">Date of birth</dt>
          <dd>{formatDay(r.dob)} <span className="text-secondary">({age})</span></dd>
          <dt className="text-secondary">UCI</dt>
          <dd>{r.uci ? <MaskedUci uci={r.uci} /> : <span className="text-secondary">Not given</span>}</dd>
          <dt className="text-secondary">Language at home</dt>
          <dd>{words.language[r.language]}</dd>
          {r.city && (
            <>
              <dt className="text-secondary">City</dt>
              <dd>{r.city}</dd>
            </>
          )}
          <dt className="text-secondary">Coordinator</dt>
          <dd className="flex flex-col gap-0.5">
            <span>{r.coordinator.name}</span>
            {r.coordinator.phone && <a href={`tel:${r.coordinator.phone.replace(/[^\d+]/g, "")}`} className="link link-hover">{r.coordinator.phone}</a>}
            {r.coordinator.email && <a href={`mailto:${r.coordinator.email}`} className="link link-hover break-all">{r.coordinator.email}</a>}
          </dd>
          <dt className="text-secondary">Reason</dt>
          <dd className="whitespace-pre-line">{r.reason}</dd>
          {r.risks.length > 0 && (
            <>
              <dt className="text-secondary">Last 90 days</dt>
              <dd>
                <ul className="flex flex-wrap gap-1.5">
                  {r.risks.map((k) => (
                    <li key={k}>
                      <Badge color="warning" variant="soft" className="h-auto min-h-5 whitespace-normal py-0.5">
                        <AlertTriangle aria-hidden />
                        {words.referralRisk[k]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
          {r.behaviors && (
            <>
              <dt className="text-secondary">Behaviors</dt>
              <dd className="whitespace-pre-line">{r.behaviors}</dd>
            </>
          )}
          {r.diagnosis && (
            <>
              <dt className="text-secondary">Diagnosis</dt>
              <dd>{r.diagnosis}</dd>
            </>
          )}
          {r.living && (
            <>
              <dt className="text-secondary">Lives</dt>
              <dd>{words.livingSituation[r.living]}</dd>
            </>
          )}
          {r.school && (
            <>
              <dt className="text-secondary">School or program</dt>
              <dd>{r.school}</dd>
            </>
          )}
          {(r.guardianName || r.guardianPhone) && (
            <>
              <dt className="text-secondary">Parent or guardian</dt>
              <dd className="flex flex-col gap-0.5">
                {r.guardianName && (
                  <span>
                    {r.guardianName}
                    {r.guardianRole && <span className="text-secondary"> · {words.guardianRole[r.guardianRole]}</span>}
                  </span>
                )}
                {r.guardianPhone && <a href={`tel:${r.guardianPhone.replace(/[^d+]/g, "")}`} className="link link-hover">{r.guardianPhone}</a>}
              </dd>
            </>
          )}
          {r.interpreter && (
            <>
              <dt className="text-secondary">Interpreter</dt>
              <dd>Needed for the family</dd>
            </>
          )}
          {r.files.length > 0 && (
            <>
              <dt className="text-secondary">Files</dt>
              <dd>
                <ul className="flex flex-col gap-1.5">
                  {r.files.map((f) => (
                    <li key={f.id} className="flex min-w-0 items-center gap-2">
                      <FileText aria-hidden className="size-4 shrink-0 text-secondary" />
                      <a href={`/referral-files/${f.id}`} target="_blank" rel="noopener" className="link link-hover min-w-0 truncate">{f.fileName}</a>
                      <span className="shrink-0 text-sm text-secondary">{fileSize(f.sizeBytes)}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
        </dl>

        {open && (
          <div className="flex flex-wrap gap-2.5">
            <AcceptDialog referral={r} bcbas={bcbas} />
            <MoveDialog id={r.id} status="contacted" name={name} />
            {r.status !== "waitlisted" && <MoveDialog id={r.id} status="waitlisted" name={name} />}
            <MoveDialog id={r.id} status="declined" name={name} />
          </div>
        )}

        <section aria-labelledby="referral-history" className="flex flex-col gap-2">
          <Heading level={3} size={6} id="referral-history">History</Heading>
          <Timeline className="[&>li]:grid-cols-[minmax(0,9rem)_auto_minmax(0,1fr)]">
            {r.events.map((e, i) => (
              <TimelineItem key={i}>
                <TimelineStart className="pb-3 text-sm text-secondary">{received(e.at, today, lang)}</TimelineStart>
                <TimelineMiddle />
                <TimelineEnd className="flex flex-col gap-0.5 pb-3">
                  <span className="font-semibold">{words.referralStatus[e.status]}</span>
                  {e.note && <span className="text-sm">{e.note}</span>}
                </TimelineEnd>
              </TimelineItem>
            ))}
          </Timeline>
        </section>
      </CardBody>
    </Card>
  );
}
