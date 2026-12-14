import Link from "next/link";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Badge,
  Heading,
  Timeline,
  TimelineEnd,
  TimelineItem,
  TimelineMiddle,
  TimelineStart,
} from "@wizeworks/silicaui-react";
import { REFERRAL_FINAL, type ReferralDetail, type StaffMember } from "@tendline/contracts";
import { AlertTriangle, Clock, FileText } from "@tendline/ui/icons";
import { SidePanel, SidePanelHeader } from "@/components/list-and-panel";
import { listName } from "@/lib/clients";
import { received } from "@/lib/crisis";
import { ageOn, fileSize } from "@/lib/format";
import { clockState, dueText } from "@/lib/referrals";
import { getWords } from "@/lib/lang";
import { AcceptDialog, MoveDialog } from "./dialogs";
import { MaskedUci } from "@/components/masked-uci";
import { ReferralClock, ReferralStatusBadge } from "./referrals-table";

/**
 * REF-04 to REF-07: one referral beside the queue, with what is needed to
 * answer it: who it is for, why, the coordinator, the clock and the history.
 */
export async function ReferralPanel({ referral: r, bcbas, today, back }: { referral: ReferralDetail; bcbas: StaffMember[]; today: string; back: string }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  const name = `${r.firstName} ${r.lastName}`;
  const open = !REFERRAL_FINAL.includes(r.status);
  const clock = clockState(r, lang);
  const age = ageOn(r.dob, today);
  // The same panel as Approvals: the details scroll, the decision row stays in view; below xl it is the page.
  return (
    <SidePanel
      back={back}
      backLabel={w.back}
      footer={
        open ? (
          <>
            <AcceptDialog referral={r} bcbas={bcbas} />
            <MoveDialog id={r.id} status="contacted" name={name} />
            {r.status !== "waitlisted" && <MoveDialog id={r.id} status="waitlisted" name={name} />}
            <MoveDialog id={r.id} status="declined" name={name} />
          </>
        ) : undefined
      }
    >
        {/* CLIENT-01: named as in the list. The service and the reference sit under the name, so the heading stays one line. */}
        <SidePanelHeader id="referral-title" title={listName(r)} aside={<ReferralStatusBadge status={r.status} />}>
          <span className="text-sm text-secondary">
            {w.referralFor(terms.serviceLong[r.service])} · <span className="font-mono">{r.reference}</span>
          </span>
        </SidePanelHeader>

        {r.status === "new" && (
          <Alert color={clock.tone === "overdue" ? "error" : clock.tone === "soon" ? "warning" : "info"} variant="soft">
            {clock.tone === "running" ? <Clock aria-hidden /> : <AlertTriangle aria-hidden />}
            <AlertContent>
              <AlertTitle>{clock.tone === "overdue" ? clock.text : w.respondBy(dueText(r.respondBy, today, lang))}</AlertTitle>
              <AlertDescription>
                {clock.tone === "overdue" ? w.wasDue(dueText(r.respondBy, today, lang)) : ""}
                {w.clockNote}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {r.reviewAge !== null && open && (
          <Alert color="warning" variant="soft">
            <AlertTriangle aria-hidden />
            <AlertContent>
              <AlertTitle>{w.reviewTitle}</AlertTitle>
              <AlertDescription>{w.reviewText(r.firstName, age, terms.serviceLong[r.service], r.reviewAge)}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {r.existingClient && open && (
          <Alert variant="soft">
            <AlertContent>
              <AlertTitle>{w.existingTitle}</AlertTitle>
              <AlertDescription>
                <Link href={`/clients/${r.existingClient.id}`} className="link font-semibold">
                  {r.existingClient.firstName} {r.existingClient.lastName}
                </Link>{" "}
                {w.existingText}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {r.clientId && (
          <Link href={`/clients/${r.clientId}`} className="btn self-start">{w.openRecord}</Link>
        )}

        <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-y-2.5 [&>dd]:max-sm:mb-2.5 [&>dt]:max-sm:text-sm">
          <dt className="text-secondary">{w.received}</dt>
          <dd>{w.receivedBy(received(r.receivedAt, today, lang), terms.referralSource[r.source])}</dd>
          {r.respondedAt && (
            <>
              <dt className="text-secondary">{w.firstResponse}</dt>
              <dd><ReferralClock r={r} /></dd>
            </>
          )}
          {r.urgency && (
            <>
              <dt className="text-secondary">{w.howSoon}</dt>
              <dd>{terms.referralUrgency[r.urgency]}</dd>
            </>
          )}
          <dt className="text-secondary">{k.regionalCenter}</dt>
          <dd>{r.regionalCenter.name}</dd>
          <dt className="text-secondary">{k.dob}</dt>
          <dd>{f.date(r.dob)} <span className="text-secondary">({age})</span></dd>
          <dt className="text-secondary">{k.uci}</dt>
          <dd>{r.uci ? <MaskedUci uci={r.uci} /> : <span className="text-secondary">{k.notGiven}</span>}</dd>
          <dt className="text-secondary">{w.languageHome}</dt>
          <dd>{terms.language[r.language]}</dd>
          {r.city && (
            <>
              <dt className="text-secondary">{k.city}</dt>
              <dd>{r.city}</dd>
            </>
          )}
          <dt className="text-secondary">{w.coordinator}</dt>
          <dd className="flex min-w-0 flex-col gap-0.5">
            <span>{r.coordinator.name}</span>
            {r.coordinator.phone && <a href={`tel:${r.coordinator.phone.replace(/[^\d+]/g, "")}`} className="link link-hover">{r.coordinator.phone}</a>}
            {/* A long address is cut at the end, never mid-word on two lines; the whole address is in the title and the link. */}
            {r.coordinator.email && <a href={`mailto:${r.coordinator.email}`} title={r.coordinator.email} className="link link-hover min-w-0 truncate">{r.coordinator.email}</a>}
          </dd>
          <dt className="text-secondary">{w.reason}</dt>
          <dd className="whitespace-pre-line">{r.reason}</dd>
          {r.risks.length > 0 && (
            <>
              <dt className="text-secondary">{w.last90}</dt>
              <dd>
                <ul className="flex flex-wrap gap-1.5">
                  {r.risks.map((risk) => (
                    <li key={risk}>
                      <Badge color="warning" variant="soft" className="h-auto min-h-5 whitespace-normal py-0.5">
                        <AlertTriangle aria-hidden />
                        {terms.referralRiskShort[risk]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
          {r.behaviors && (
            <>
              <dt className="text-secondary">{w.behaviors}</dt>
              <dd className="whitespace-pre-line">{r.behaviors}</dd>
            </>
          )}
          {r.diagnosis && (
            <>
              <dt className="text-secondary">{w.diagnosis}</dt>
              <dd>{r.diagnosis}</dd>
            </>
          )}
          {r.living && (
            <>
              <dt className="text-secondary">{w.lives}</dt>
              <dd>{terms.livingSituation[r.living]}</dd>
            </>
          )}
          {r.school && (
            <>
              <dt className="text-secondary">{w.school}</dt>
              <dd>{r.school}</dd>
            </>
          )}
          {(r.guardianName || r.guardianPhone) && (
            <>
              <dt className="text-secondary">{w.guardian}</dt>
              <dd className="flex flex-col gap-0.5">
                {r.guardianName && (
                  <span>
                    {r.guardianName}
                    {r.guardianRole && <span className="text-secondary"> · {terms.guardianRole[r.guardianRole]}</span>}
                  </span>
                )}
                {r.guardianPhone && <a href={`tel:${r.guardianPhone.replace(/[^\d+]/g, "")}`} className="link link-hover">{r.guardianPhone}</a>}
              </dd>
            </>
          )}
          {r.interpreter && (
            <>
              <dt className="text-secondary">{w.interpreter}</dt>
              <dd>{w.interpreterNeeded}</dd>
            </>
          )}
          {r.files.length > 0 && (
            <>
              <dt className="text-secondary">{w.files}</dt>
              <dd>
                <ul className="flex flex-col gap-1.5">
                  {r.files.map((f) => (
                    <li key={f.id} className="row-link-host -mx-1 flex min-w-0 items-center gap-2 rounded-field px-1">
                      <FileText aria-hidden className="size-4 shrink-0 text-secondary" />
                      <a href={`/referral-files/${f.id}`} target="_blank" rel="noopener" className="link link-hover min-w-0 truncate row-link">{f.fileName}</a>
                      <span className="shrink-0 text-sm text-secondary">{fileSize(f.sizeBytes)}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
        </dl>

        <section aria-labelledby="referral-history" className="flex flex-col gap-2">
          <Heading level={3} size={6} id="referral-history">{w.history}</Heading>
          <Timeline className="[&>li]:grid-cols-[minmax(0,9rem)_auto_minmax(0,1fr)]">
            {r.events.map((e, i) => (
              <TimelineItem key={i}>
                <TimelineStart className="pb-3 text-sm text-secondary">{received(e.at, today, lang)}</TimelineStart>
                <TimelineMiddle />
                <TimelineEnd className="flex flex-col gap-0.5 pb-3">
                  <span className="font-semibold">{terms.referralStatus[e.status]}</span>
                  {e.note && <span className="text-sm">{e.note}</span>}
                </TimelineEnd>
              </TimelineItem>
            ))}
          </Timeline>
        </section>
    </SidePanel>
  );
}
