"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GoalChangeKind, GoalDirection, GoalMethod } from "@tendline/contracts";
import type { Terms } from "@tendline/i18n";
import { goalValue } from "./goal-value";

/** One visit's value (GOAL-03). The staff app sends the visit so the readout can link to it; the portal never does. */
export interface GoalChartPoint {
  day: string;
  value: number;
  /** Trials, or minutes of visit for a rate. */
  of: number | null;
  visitId?: string;
}

/** The chart's words, in the reader's language. */
export interface GoalChartWords {
  chartLabel: (goal: string) => string;
  targetLine: (target: string, direction: GoalDirection) => string;
  point: (day: string, value: string) => string;
  ofTrials: (n: number) => string;
  ofMinutes: (n: number) => string;
}

const HEIGHT = 256;
/** The room above the plot holds the key to the dashed line, where no value can draw over it. */
const PAD = { top: 30, right: 14, bottom: 30, left: 48 } as const;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** Round steps for the value axis: 1, 2 or 5 times a power of ten. */
function niceStep(max: number) {
  const rough = max / 4;
  const p = 10 ** Math.floor(Math.log10(rough || 1));
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= rough) ?? rough;
}

/**
 * GOAL-04, GOAL-06: each visit's value as a line, the target as a dashed line,
 * and a dotted mark where the goal changed. Drawn in SVG from the values (no
 * chart library), at the width it is shown so the text stays readable on a
 * phone. Each point takes focus; arrow keys move between them, and the readout
 * under the chart names the day and value. The staff app adds a link to the
 * visit there (`readout`); the family portal shows the value only.
 */
export function GoalChart({
  name,
  points,
  changes,
  target,
  direction,
  method,
  from,
  to,
  words: w,
  terms,
  date,
  dateShort,
  readout,
}: {
  name: string;
  points: GoalChartPoint[];
  changes: { on: string; kind: GoalChangeKind }[];
  target: number;
  direction: GoalDirection;
  method: GoalMethod;
  from: string;
  to: string;
  words: GoalChartWords;
  terms: Pick<Terms, "goalUnit" | "goalChange">;
  /** "Dec 1, 2026": the readout. */
  date: (iso: string) => string;
  /** "Dec 1": the axis and each point's name. */
  dateShort: (iso: string) => string;
  /** More for the readout line after the value, such as a link to the visit. */
  readout?: (point: GoalChartPoint) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [picked, setPicked] = useState<number | null>(points.length ? points.length - 1 : null);
  const dots = useRef<Array<SVGCircleElement | null>>([]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const step = niceStep(Math.max(target, ...points.map((p) => p.value)) * 1.1 || 1);
  const top = Math.ceil((Math.max(target, ...points.map((p) => p.value)) * 1.1 || 1) / step) * step;
  const x0 = dayNumber(from);
  const span = Math.max(1, dayNumber(to) - x0);
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const xOf = (iso: string) => PAD.left + ((dayNumber(iso) - x0) / span) * plotW;
  const yOf = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const line = points.map((p, i) => `${i ? "L" : "M"}${xOf(p.day).toFixed(1)},${yOf(p.value).toFixed(1)}`).join(" ");
  const value = (v: number) => goalValue(v, method, terms);
  const at = picked === null ? null : points[picked];

  function move(i: number) {
    const next = Math.max(0, Math.min(points.length - 1, i));
    setPicked(next);
    dots.current[next]?.focus();
  }

  const of = (p: GoalChartPoint) => (p.of === null ? null : method === "trials" ? w.ofTrials(p.of) : method === "rate" ? w.ofMinutes(p.of) : null);

  return (
    <div className="flex flex-col gap-2">
      <div ref={box} className="w-full">
        <svg width={width} height={HEIGHT} role="group" aria-label={w.chartLabel(name)} className="block overflow-visible text-xs">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={yOf(v)} y2={yOf(v)} className="text-base-300" stroke="currentColor" />
              <text x={PAD.left - 6} y={yOf(v)} dy="0.32em" textAnchor="end" className="fill-current text-secondary tabular-nums">
                {value(v)}
              </text>
            </g>
          ))}
          {changes.map((c, i) => {
            const x = xOf(c.on);
            if (x < PAD.left || x > width - PAD.right) return null;
            return (
              <line key={`${c.on}-${i}`} x1={x} x2={x} y1={PAD.top} y2={PAD.top + plotH} stroke="currentColor" strokeDasharray="2 3" className="text-secondary">
                <title>{`${dateShort(c.on)} · ${terms.goalChange[c.kind]}`}</title>
              </line>
            );
          })}
          <g className="text-secondary">
            <line x1={PAD.left} x2={width - PAD.right} y1={yOf(target)} y2={yOf(target)} stroke="currentColor" strokeWidth={1.5} strokeDasharray="6 4" />
            <line x1={PAD.left} x2={PAD.left + 22} y1={8} y2={8} stroke="currentColor" strokeWidth={1.5} strokeDasharray="6 4" />
            <text x={PAD.left + 28} y={8} dy="0.32em" className="fill-current">
              {w.targetLine(value(target), direction)}
            </text>
          </g>
          <g className="text-primary">
            {points.length > 1 && <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />}
            {points.map((p, i) => (
              <circle
                key={p.visitId ?? `${p.day}-${i}`}
                ref={(el) => {
                  dots.current[i] = el;
                }}
                cx={xOf(p.day)}
                cy={yOf(p.value)}
                r={picked === i ? 6 : 4}
                fill="currentColor"
                stroke="var(--color-base-100)"
                strokeWidth={2}
                tabIndex={picked === i || (picked === null && i === 0) ? 0 : -1}
                role="button"
                aria-label={w.point(dateShort(p.day), value(p.value))}
                aria-pressed={picked === i}
                className="cursor-pointer outline-none focus-visible:stroke-[var(--color-base-content)]"
                onClick={() => setPicked(i)}
                onFocus={() => setPicked(i)}
                onMouseEnter={() => setPicked(i)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowUp") move(i + 1);
                  else if (e.key === "ArrowLeft" || e.key === "ArrowDown") move(i - 1);
                  else if (e.key === "Home") move(0);
                  else if (e.key === "End") move(points.length - 1);
                  else return;
                  e.preventDefault();
                }}
              />
            ))}
          </g>
          <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} stroke="currentColor" className="text-secondary" />
          <text x={PAD.left} y={HEIGHT - 8} className="fill-current text-secondary">{dateShort(from)}</text>
          <text x={width - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-current text-secondary">{dateShort(to)}</text>
        </svg>
      </div>
      <p className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1" aria-live="polite">
        {at && (
          <>
            <span className="font-semibold tabular-nums">{w.point(date(at.day), value(at.value))}</span>
            {of(at) && <span className="text-secondary">{of(at)}</span>}
            {readout?.(at)}
          </>
        )}
      </p>
    </div>
  );
}
