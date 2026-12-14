import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { VISIT_CHECK_FLAGS, type MyDay, type SessionNotePage, type VisitCheck, type VisitDetail } from "@tendline/contracts";
import { AlertTriangle, Car, ChevronRight, CircleCheck, CircleDashed } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { LateLine } from "@/components/state-label";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { progress } from "@/lib/note";
import { myVisit, visitPath } from "@/lib/visit";
import { flagLine } from "@/lib/visit-flag";
import { Elapsed } from "../elapsed";
import { CheckOutButton } from "./check-out-button";
import { ExpensesCard } from "./expenses-card";
import { TripCard } from "./trip-card";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkout.title };
}

type Words = Awaited<ReturnType<typeof getWords>>;

/** `late`: the time check failed because check-in was late; it reads as on Today. */
type Line = { ok: boolean | null; text: string; late?: boolean };

export default async function CheckOutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  if (v.status !== "in_progress" || !v.checkIn) redirect(`/visits/${id}`);
  // After check-out the miles and expenses can still change until the note is signed (EXP-02).
  const out = v.checkOut;
  const [noteRes, dayRes] = await Promise.all([api(`/visits/${id}/note`), api("/me/day")]);
  const note = noteRes.ok ? ((await noteRes.json()) as SessionNotePage) : null;
  const day = dayRes.ok ? ((await dayRes.json()) as MyDay) : null;
  // The next visit today not started yet, and the drive to it from here.
  const next = day?.visits.find((x) => x.id !== id && x.status === "scheduled");
  const drive = next ? day!.drives.find((d) => d.visitId === next.id) : undefined;
  const w = await getWords();
  const { t, f } = w;

  // The next visit, late or not, in the same words as Today.
  const upNext = next && (
    <Card>
      <CardBody className="gap-1">
        <Heading level={2} size={6}>{t.checkout.upNext}</Heading>
        <Link href={visitPath(next)} className="-mx-1 flex items-center justify-between gap-3 rounded-field px-1 py-1 hover:bg-base-200">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-semibold">{clientName(next.client)}</span>
            <span className="text-sm text-secondary">
              {[f.clockRange(next.scheduledStart.time, next.scheduledEnd.time), drive && f.miles(drive.miles)].filter(Boolean).join(" · ")}
            </span>
            {next.late && <LateLine text={t.home.late(f.clock(next.scheduledStart.time))} />}
          </span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
        </Link>
        {drive && !next.late && (
          <p className="flex items-center gap-2 text-sm text-secondary">
            <Car aria-hidden className="size-4 shrink-0" />
            {t.checkout.leaveBy(f.clock(drive.leaveBy))}
          </p>
        )}
      </CardBody>
    </Card>
  );

  const lines: Line[] = [checkLine(v, "card", w), checkLine(v, "location", w), checkLine(v, "time", w), checkLine(v, "authorization", w), noteLine(note, w)];
  const flagged = v.flags.length > 0;

  return (
    <>
      <AppBar
        start={<BackLink href={out ? `/visits/${id}/note` : `/visits/${id}`} label={out ? t.checkout.backToNote : t.checkout.backToVisit} />}
        title={out ? t.checkout.afterTitle : t.checkout.title}
      />
      <main className={`${PAGE} flex max-w-6xl flex-col gap-4 pb-40 md:gap-5 lg:pb-12`}>
        {/* From 768 px the time, trip and expenses are on the left and the checks on the right. Up next
            follows the expenses on a phone and tablet, and goes under the checks from 1024 px, where the
            left column is already long. */}
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-5">
        <div className="flex flex-col gap-4 md:gap-5">
        <Card>
          <CardBody className="gap-1">
            <span className="text-xl font-semibold">{clientName(v.client)}</span>
            <span className="text-sm text-secondary">{v.service.name}</span>
            {out ? (
              <span className="text-sm text-secondary">{t.checkout.checkedOutRange(f.clockRange(v.checkIn.time, out.time))}</span>
            ) : (
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-secondary">{t.checkout.sinceToNow(f.clock(v.checkIn.time))}</span>
                {mine.minutesSoFar !== null && <Elapsed minutes={mine.minutesSoFar} />}
              </div>
            )}
            {!out && mine.unitsSoFar !== null && (
              <span className="text-sm text-secondary">{t.checkout.billsIfNow(f.billed(mine.unitsSoFar, v.service.unit))}</span>
            )}
            <span className="text-sm text-secondary">{t.checkout.bookedRange(f.clockRange(v.scheduledStart.time, v.scheduledEnd.time))}</span>
          </CardBody>
        </Card>

        {v.trip && <TripCard visit={v} flagPercent={mine.limits.mileageFlagPercent} />}
        <ExpensesCard visitId={id} expenses={v.expenses} />

        {upNext && <div className="lg:hidden">{upNext}</div>}
        </div>

        <div className="flex flex-col gap-4 md:gap-5">
        <Card>
          <CardBody className="gap-1 pb-2">
            <Heading level={2} size={6}>
              {t.checkout.checks}
            </Heading>
            <List className="-mx-1">
              {lines.map((l) => (
                <ListRow key={l.text} className="items-start gap-2.5 px-1 py-2.5 text-sm">
                  {l.late ? (
                    <LateLine text={l.text} />
                  ) : l.ok === true ? (
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  ) : l.ok === false ? (
                    <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                  ) : (
                    <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
                  )}
                  {!l.late && <span>{l.text}</span>}
                </ListRow>
              ))}
            </List>
            <p className="pt-1 text-sm text-secondary">
              {flagged
                ? t.checkout.flaggedText
                : t.checkout.allPassText}
            </p>
          </CardBody>
        </Card>
        {upNext && <div className="max-lg:hidden">{upNext}</div>}
        </div>
        </div>
      </main>
      {out ? (
        <ActionFooter>
          <p className="text-sm text-secondary">{t.checkout.afterText}</p>
          <Link href={`/visits/${id}/note`} className="btn btn-primary btn-lg w-full md:w-auto md:px-8">
            {t.checkout.backToNote}
          </Link>
        </ActionFooter>
      ) : (
        <CheckOutButton visitId={id} client={clientName(v.client)} />
      )}
    </>
  );
}

/** One check as a line: what passed, or the first thing flagged. */
function checkLine(v: VisitDetail, check: VisitCheck, w: Words): Line {
  const { t } = w;
  const flag = v.flags.find((f) => VISIT_CHECK_FLAGS[check].includes(f.code));
  if (flag) return { ok: false, text: flagLine(flag, v.scheduledStart, w), late: flag.code === "OFF_SCHEDULE" && (flag.minutes ?? 0) > 0 };
  switch (check) {
    case "card":
      return { ok: true, text: v.checkInMethod === "site" ? t.checkout.noCardAtFacility : t.checkout.cardScanned };
    case "location":
      return { ok: true, text: v.facility ? t.checkout.locationFacility : t.checkout.locationClient };
    case "time":
      return { ok: true, text: t.checkout.onTime };
    default:
      return { ok: true, text: t.checkout.inAuthorization };
  }
}

function noteLine(page: SessionNotePage | null, { t }: Words): Line {
  if (!page?.template) return { ok: null, text: t.checkout.noNote };
  const { done, of } = progress(page.template.fields, page.note?.answers ?? {}, page);
  return done === of
    ? { ok: true, text: t.checkout.noteReady }
    : { ok: null, text: t.checkout.noteProgress(done, of) };
}
