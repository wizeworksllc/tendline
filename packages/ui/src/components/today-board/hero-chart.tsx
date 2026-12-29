"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Card } from "@wizeworks/silicaui-react";
import type { HeroData, HeroTab } from "./hero-data";

/** The points as one line in a 100 by 100 box, stretched to the plot. A day with nothing to measure is stepped over. */
const lineOf = (values: (number | null)[]) =>
  values
    .map((v, i) => (v === null ? null : `${((i / (values.length - 1)) * 100).toFixed(2)},${(100 - v * 100).toFixed(2)}`))
    .filter((p) => p !== null)
    .map((p, i) => `${i ? "L" : "M"}${p}`)
    .join(" ");

/** The same line closed along the foot of the plot. */
function areaOf(values: (number | null)[]) {
  const seen = values.flatMap((v, i) => (v === null ? [] : [(i / (values.length - 1)) * 100]));
  return seen.length > 1 ? `${lineOf(values)} L${seen.at(-1)!.toFixed(2)},100 L${seen[0]!.toFixed(2)},100 Z` : "";
}

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/**
 * D-173: the large chart at the top of Today, on the agency's own colour. Each
 * number over it is a button that draws that number, day by day, with the same
 * time just before as a dashed line. The day under the pointer or the finger
 * is read out in the bar below, so nothing shows on hover alone; the arrow
 * keys move it too. Drawn in SVG from the values, as the goal chart is.
 */
export function HeroChart({ data, label, open }: { data: HeroData; /** Each chart's name, for a screen reader. */ label: string[]; /** Each number's way to the page behind it, drawn by the app. */ open: ReactNode[] }) {
  const [picked, setPicked] = useState(0);
  const last = data.days.length - 1;
  const [day, setDay] = useState(last);
  const at = Math.min(picked, data.tabs.length - 1);
  const tab = data.tabs[at]!;
  const i = Math.min(day, last);

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setDay(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))));
  };
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setDay(Math.max(0, Math.min(last, to)));
  };

  return (
    <Card className="@container h-full border-primary bg-primary text-primary-content">
      <div className="flex h-full flex-col gap-3 p-2.5 @2xl:px-3.5 @2xl:pb-3.5">
        <div className="grid grid-cols-2 gap-1 @xl:auto-cols-fr @xl:grid-flow-col @xl:grid-cols-none">
          {data.tabs.map((t, n) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={n === at}
              onClick={() => setPicked(n)}
              className={`flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-field px-2.5 py-3 text-start @sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content ${n === at ? "bg-primary-content text-primary" : "hover:bg-primary-content/10"}`}
            >
              <span className="text-sm font-semibold">{t.label}</span>
              <span className="truncate text-2xl leading-tight @sm:text-3xl font-semibold tabular-nums">{t.total}</span>
              <span className="truncate text-sm">{t.change}</span>
            </button>
          ))}
        </div>
        <Plot tab={tab} axis={data.axis} i={i} last={last} label={label[at] ?? tab.label} said={`${data.days[i]}: ${tab.nowText[i]}`} follow={follow} keys={keys} />
        <div className="flex min-h-10 flex-wrap items-center gap-x-6 gap-y-1 rounded-field bg-tile-main-deep px-4 py-2 text-sm text-white" data-readout>
          <span className="font-semibold @xl:min-w-24">{data.days[i]}</span>
          <Key text={data.nowLabel} value={tab.nowText[i]!} />
          <Key text={data.beforeLabel} value={tab.beforeText[i]!} faint />
          <span className="@xl:ms-auto">{open[at]}</span>
        </div>
      </div>
    </Card>
  );
}

function Key({ text, value, faint = false }: { text: string; value: string; faint?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      {/* slop-ok: a line's key in the chart's legend, not a box */}
      <span aria-hidden className={`w-4 border-t-3 border-white ${faint ? "border-dashed opacity-70" : ""}`} />
      {text}
      <span className="font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function Plot({ tab, axis, i, last, label, said, follow, keys }: { tab: HeroTab; axis: HeroData["axis"]; i: number; last: number; label: string; said: string; follow: (e: PointerEvent<HTMLDivElement>) => void; keys: (e: KeyboardEvent) => void }) {
  const x = pct(i / last);
  const top = tab.ticks.length - 1;
  const [now, before] = [tab.now[i], tab.before[i]];
  return (
    <div className="flex flex-1 flex-col gap-2 pe-2.5 ps-2 pt-2">
      <div className="flex min-h-40 flex-1 gap-2 @2xl:min-h-48">
        {/* The widest label keeps the room; each one sits on its line. */}
        <div aria-hidden className="relative text-sm tabular-nums">
          <span className="invisible">{tab.ticks.reduce((a, b) => (b.length > a.length ? b : a))}</span>
          {tab.ticks.map((t, n) => (
            <span key={n} className="absolute end-0 -translate-y-1/2 leading-none" style={{ top: pct(1 - n / top) }}>
              {t}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={i}
          aria-valuetext={said}
          onPointerMove={follow}
          onPointerDown={follow}
          onKeyDown={keys}
          className="relative flex-1 cursor-crosshair touch-pan-y rounded-selector focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-content"
        >
          {tab.ticks.map((_, n) => (
            <span key={n} aria-hidden className="absolute inset-x-0 border-t border-primary-content/25" style={{ top: pct(1 - n / top) }} />
          ))}
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" stroke="currentColor" strokeLinejoin="round">
            <path d={areaOf(tab.now)} fill="currentColor" stroke="none" opacity={0.14} />
            <path d={lineOf(tab.before)} strokeWidth={1.5} strokeDasharray="4 4" opacity={0.65} vectorEffect="non-scaling-stroke" />
            <path d={lineOf(tab.now)} strokeWidth={2.25} vectorEffect="non-scaling-stroke" />
          </svg>
          <span aria-hidden className="absolute inset-y-0 border-s border-primary-content/70" style={{ left: x }} />
          {typeof before === "number" && <span aria-hidden className="absolute size-2 -translate-1/2 rounded-full bg-primary-content/70" style={{ left: x, top: pct(1 - before) }} />}
          {typeof now === "number" && <span aria-hidden className="absolute size-3 -translate-1/2 rounded-full border-2 border-primary bg-primary-content" style={{ left: x, top: pct(1 - now) }} />}
        </div>
      </div>
      <div aria-hidden className="flex gap-2 text-sm">
        <span className="invisible h-0 tabular-nums">{tab.ticks.reduce((a, b) => (b.length > a.length ? b : a))}</span>
        <div className="relative h-5 flex-1">
          {axis.map((a, n) => (
            <span
              key={n}
              className={`absolute whitespace-nowrap ${n === 0 ? "" : n === axis.length - 1 ? "-translate-x-full" : `-translate-x-1/2 ${n % 2 ? "@max-md:hidden" : ""}`}`}
              style={{ left: pct(a.at) }}
            >
              {a.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
