import { redirect } from "next/navigation";
import type { MyDay, IndividualNotePage } from "@tendline/contracts";
import { Clock, Hourglass } from "@tendline/ui/icons";
import { PAGE } from "@/components/app-bar";
import { Fact } from "@/components/today/top-card";
import { CheckCard } from "@/components/visit/check-rows";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import { visitCostWords } from "@tendline/i18n";
import { CardHead } from "@/components/card-head";
import { LogCosts } from "@/components/service-logs/log-costs";
import { FACTS } from "@/components/visit/facts";
import { LeaveCard } from "@/components/visit/leave-card";
import { UpNextCard } from "@/components/visit/side-cards";
import { StepBar } from "@/components/visit/step-bar";
import { TimeCard } from "@/components/visit/time-card";
import { api } from "@/lib/api";
import { checkOutRows } from "@/lib/check-rows";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { dayStops, nextAfter } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { openLogHref } from "@/lib/service-logs";
import { CheckOutButton } from "./check-out-button";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkout.title };
}

/**
 * VISIT-03, VISIT-22: the end of a visit. The time and what it bills, what is
 * still not recorded, the miles and expenses, the checks and the next stop.
 * On a phone, a check that did not pass moves up under the time.
 */
export default async function CheckOutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  // After check-out the miles and expenses are beside the note, until the visit is submitted (EXP-02, D-128).
  if (v.checkOut) redirect(openLogHref(id));
  if (v.status !== "in_progress" || !v.checkIn) redirect(`/visits/${id}`);
  const [noteRes, dayRes, words] = await Promise.all([api(`/visits/${id}/note`), api("/me/day"), getWords()]);
  const note = noteRes.ok ? ((await noteRes.json()) as IndividualNotePage) : null;
  const next = dayRes.ok ? nextAfter(dayStops((await dayRes.json()) as MyDay), id) : undefined;
  const { t, f } = words;
  const w = t.checkout;
  const rows = checkOutRows(mine, words);
  const review = rows.some((r) => r.tone === "warning");
  const left = mine.unitsLeft - (mine.unitsSoFar ?? 0);
  return (
    <>
      <StepBar mine={mine} title={w.title} short={w.barTitle} back={{ href: `/visits/${id}/run`, label: w.backToVisit, text: t.visit.title }} words={words} />
      {/* One column on a phone; the time over two columns on a tablet; from 1024 px the checks are a side column. */}
      <main className={`${PAGE} grid grid-cols-1 content-start gap-page pb-40 md:grid-cols-2 md:items-start lg:grid-cols-[minmax(0,1fr)_20rem] lg:pb-12`}>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-page">
          <div className="min-w-0 max-md:order-1 md:col-span-2">
            <TimeCard minutes={mine.minutesSoFar ?? 0} booked={v.scheduledMinutes} bills={v.service.unit}>
              <div className="@container">
                <div className={FACTS}>
                  <Fact icon={<Clock aria-hidden />}>{t.home.checkedInAt(f.clock(v.checkIn.time), f.clock(v.scheduledEnd.time))}</Fact>
                  {left >= 0 && <Fact icon={<Hourglass aria-hidden />}>{w.leftAfter(f.units(left, v.service.unit))}</Fact>}
                </div>
              </div>
            </TimeCard>
          </div>
          <div className="contents md:flex md:min-w-0 md:flex-col md:gap-page">
            <LeaveCard mine={mine} note={note} words={words} className="max-md:order-3" />
            <div className="min-w-0 max-md:order-4">
              <Card>
                <CardBody className="gap-3">
                  <CardHead title={visitCostWords(words.lang).title} />
                  <LogCosts visit={v} />
                </CardBody>
              </Card>
            </div>
          </div>
        </div>
        <div className="contents md:flex md:min-w-0 md:flex-col md:gap-page">
          <CheckCard title={w.checks.title} rows={rows} words={{ pass: w.checks.allPass, review: w.checks.review }} className={review ? "max-md:order-2" : "max-md:order-5"} />
          {next && (
            <div className="min-w-0 max-md:order-6">
              <UpNextCard stop={next} words={words} />
            </div>
          )}
        </div>
      </main>
      <CheckOutButton visitId={id} client={clientName(v.client)} />
    </>
  );
}
