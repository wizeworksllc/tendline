"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import type { MapTiles } from "@tendline/adapter-map";
import { PinMap } from "@tendline/adapter-map/pin-map";
import { VISIT_PIN_STATES, type VisitMapPin, type VisitPinState } from "@tendline/contracts";
import { ChevronRight, MapPin } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { useWords } from "@/components/lang";

/** Pin colours follow the state words, and every pin also says its state to a screen reader. */
const PIN: Record<VisitPinState, string> = { // slop-ok: colour classes, not words; the words are terms.visitPinState
  verified: "bg-success text-success-content",
  in_progress: "bg-info text-info-content",
  review: "bg-warning text-warning-content",
  other: "bg-neutral text-neutral-content",
};
const TONE: Record<VisitPinState, Tone> = { verified: "ok", in_progress: "waiting", review: "warning", other: "muted" };

/**
 * VISIT-01, D-47: the day's check-in points. Choosing a pin marks its row;
 * choosing a row brings its pin into view. The list is the whole map in words,
 * so nobody needs the picture to use the page.
 */
export function VisitsMap({ tiles, pins, waiting }: { tiles: MapTiles | null; pins: VisitMapPin[]; waiting: number }) {
  const { t: words, terms, f } = useWords();
  const t = words.visits.map;
  const pinLabel = (p: VisitMapPin) => t.pin(p.initials, p.staff.name, f.clock(p.checkIn), terms.visitPinState[p.state]);
  const [chosen, setChosen] = useState<string | null>(null);

  const choose = (id: string) => {
    setChosen(id);
    document.getElementById(`pin-row-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-2">
        {tiles ? (
          <Card className="overflow-hidden">
            <PinMap
              tiles={tiles}
              pins={pins}
              focus={chosen}
              label={t.label}
              className="h-[420px] w-full lg:h-[620px]"
              renderPin={(p) => (
                <button
                  type="button"
                  aria-label={pinLabel(p)}
                  aria-pressed={chosen === p.id}
                  onClick={() => choose(p.id)}
                  className={`grid size-9 cursor-pointer place-items-center rounded-full border-2 border-base-100 text-xs font-bold ${PIN[p.state]} ${chosen === p.id ? "ring-2 ring-primary ring-offset-2 ring-offset-base-100" : ""}`}
                >
                  {p.initials}
                </button>
              )}
            />
          </Card>
        ) : (
          <Card className="h-[420px] lg:h-[620px]">
            <CardBody className="justify-center">
              <EmptyState
                icon={<MapPin aria-hidden />}
                title={t.notSetUp}
                description={t.notSetUpText}
              />
            </CardBody>
          </Card>
        )}
        <ul aria-label={t.colours} className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-secondary">
          {VISIT_PIN_STATES.map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span aria-hidden className={`size-3 rounded-full ${PIN[s]}`} />
              {terms.visitPinState[s]}
            </li>
          ))}
        </ul>
        <p className="text-sm text-secondary">{t.footnote}</p>
      </div>

      <Card className="min-w-0 flex-[1_1_300px]">
        <CardBody className="gap-3">
          <Heading level={2} size={5}>
            {t.list} <span className="font-normal text-secondary">({pins.length})</span>
          </Heading>
          {pins.length ? (
            <ul className="-mx-2 flex max-h-[560px] flex-col overflow-y-auto">
              {pins.map((p) => (
                <li
                  key={p.id}
                  id={`pin-row-${p.id}`}
                  className={`flex items-center gap-2 rounded-field px-2 py-2 ${chosen === p.id ? "bg-base-200" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setChosen(p.id)}
                    aria-pressed={chosen === p.id}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 text-left"
                  >
                    <span className="font-semibold">
                      {p.initials} <span className="font-normal text-secondary">·</span> {p.staff.name}
                    </span>
                    <span className="text-sm tabular-nums text-secondary">
                      {f.clock(p.checkIn)} · {terms.visitLocation[p.location]}
                      {p.city && ` · ${p.city}`}
                    </span>
                    <StateLabel text={terms.visitPinState[p.state]} tone={TONE[p.state]} />
                  </button>
                  <Link href={`/visits/${p.id}`} className="btn btn-ghost btn-square btn-sm" aria-label={t.open(p.initials, f.clock(p.checkIn))}>
                    <ChevronRight aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<MapPin aria-hidden />} title={t.noneYet} description={t.noneYetText} />
          )}
          {waiting > 0 && (
            <p className="text-sm text-secondary">
              {t.noPoint(waiting)}
            </p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
