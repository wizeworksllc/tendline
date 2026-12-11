import { redirect } from "next/navigation";
import { Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { VISIT_CHECK_FLAGS, type SessionNotePage, type VisitCheck, type VisitDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, CircleDashed } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { progress } from "@/lib/note";
import { myVisit } from "@/lib/visit";
import { CheckOutButton } from "./check-out-button";
import { ExpensesCard } from "./expenses-card";
import { TripCard } from "./trip-card";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkout.title };
}

type Words = Awaited<ReturnType<typeof getWords>>;

type Line = { ok: boolean | null; text: string };

export default async function CheckOutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  if (v.status !== "in_progress" || !v.checkIn) redirect(`/visits/${id}`);
  if (v.checkOut) redirect(`/visits/${id}/note`);
  const noteRes = await api(`/visits/${id}/note`);
  const note = noteRes.ok ? ((await noteRes.json()) as SessionNotePage) : null;
  const w = await getWords();
  const { t, f } = w;

  const lines: Line[] = [checkLine(v, "card", w), checkLine(v, "location", w), checkLine(v, "time", w), checkLine(v, "authorization", w), noteLine(note, w)];
  const flagged = v.flags.length > 0;

  return (
    <>
      <AppBar start={<BackLink href={`/visits/${id}`} label={t.checkout.backToVisit} />} title={t.checkout.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-40 md:gap-5 md:pb-12`}>
        {/* From 768 px the time, trip and expenses are on the left and the checks on the right. */}
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-5">
        <div className="flex flex-col gap-4 md:gap-5">
        <Card>
          <CardBody className="gap-1">
            <span className="text-lg font-semibold">{clientName(v.client)}</span>
            <span className="text-sm text-base-content/70">{v.service.name}</span>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-base-content/70">{t.checkout.sinceToNow(f.clock(v.checkIn.time))}</span>
              <span className="text-lg font-semibold tabular-nums">{f.duration(mine.minutesSoFar ?? 0)}</span>
            </div>
            {mine.unitsSoFar !== null && (
              <span className="text-sm text-base-content/70">{t.checkout.billsIfNow(f.units(mine.unitsSoFar, v.service.unit))}</span>
            )}
          </CardBody>
        </Card>

        {v.trip && <TripCard visit={v} flagPercent={mine.limits.mileageFlagPercent} />}
        <ExpensesCard visitId={id} expenses={v.expenses} />
        </div>

        <Card>
          <CardBody className="gap-1 pb-2">
            <Heading level={2} size={6}>
              {t.checkout.checks}
            </Heading>
            <List className="-mx-1">
              {lines.map((l) => (
                <ListRow key={l.text} className="items-start gap-2.5 px-1 py-2.5 text-sm">
                  {l.ok === true ? (
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  ) : l.ok === false ? (
                    <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                  ) : (
                    <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0 text-base-content/60" />
                  )}
                  <span>{l.text}</span>
                </ListRow>
              ))}
            </List>
            <p className="pt-1 text-sm text-base-content/70">
              {flagged
                ? t.checkout.flaggedText
                : t.checkout.allPassText}
            </p>
          </CardBody>
        </Card>
        </div>
      </main>
      <CheckOutButton visitId={id} client={clientName(v.client)} />
    </>
  );
}

/** One check as a line: what passed, or the first thing flagged. */
function checkLine(v: VisitDetail, check: VisitCheck, { t, terms }: Words): Line {
  const flag = v.flags.find((f) => VISIT_CHECK_FLAGS[check].includes(f.code));
  if (flag) return { ok: false, text: terms.visitFlag[flag.code] };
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
  const { done, of } = progress(page.template.fields, page.note?.answers ?? {}, page.behaviors);
  return done === of
    ? { ok: true, text: t.checkout.noteReady }
    : { ok: null, text: t.checkout.noteProgress(done, of) };
}
