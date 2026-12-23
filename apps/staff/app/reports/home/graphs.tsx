"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { buildSilicaEChartsTheme, Chart, type EChartsOption } from "@wizeworks/silicaui-charts";
import type { ReportName, ReportTrends } from "@tendline/contracts";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Table2 } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { buildCards, valueText, type Card as CardModel, type ChartSpec, type Delta, type ValueKind } from "./cards";

/** The theme's chart colors and a quiet ink for reference lines, read once the page is in the browser. */
function useChartInks() {
  const [inks, setInks] = useState<{ palette: string[]; muted?: string }>({ palette: [] });
  useEffect(() => {
    const read = () => {
      const theme = buildSilicaEChartsTheme() as { color?: string[] };
      const content = getComputedStyle(document.documentElement).getPropertyValue("--color-base-content").trim();
      setInks({ palette: theme.color ?? [], muted: content ? `color-mix(in oklab, ${content} 60%, transparent)` : undefined });
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return inks;
}

/** "$20K" on the axis; the tooltip and table keep the full amount. */
function axisText(kind: ValueKind, v: number): string {
  if (kind === "percent") return `${v}%`;
  if (kind === "cents") return v >= 100_000 ? `$${Math.round(v / 100_000)}K` : `$${Math.round(v / 100)}`;
  return v.toLocaleString("en-US");
}

/** A tick step people read easily: 5, 10, 20, 25, 50 and so on. */
function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p);
}

function optionOf(spec: ChartSpec, inks: { palette: string[]; muted?: string }): EChartsOption {
  const color = (slot: number) => inks.palette[slot];
  const lastIndex = spec.labels.length - 1;
  const stackTop = [...spec.series].reverse().find((s) => !s.ghost);
  // With both ends set, the ticks fall on easy numbers and the ends on ticks.
  const step = spec.min !== undefined && spec.max !== undefined ? niceStep((spec.max - spec.min) / 4) : undefined;
  const min = step ? Math.floor(spec.min! / step) * step : spec.min;
  const max = step ? Math.ceil(spec.max! / step) * step : spec.max;
  return {
    grid: { left: 4, right: 12, top: spec.ref ? 22 : 12, bottom: 4, containLabel: true },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: spec.kind === "bar" ? "shadow" : "line" },
      valueFormatter: (v) => valueText(spec.value, typeof v === "number" ? v : null),
      formatter: undefined,
    },
    xAxis: {
      type: "category",
      data: spec.labels.map((label, i) => ({ value: label, long: spec.long[i] })),
      boundaryGap: spec.kind === "bar",
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { hideOverlap: true },
    },
    yAxis: {
      type: "value",
      min,
      max,
      splitNumber: 4,
      interval: step,
      minInterval: spec.value === "count" ? 1 : undefined,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { formatter: (v: number) => axisText(spec.value, v) },
    },
    series: spec.series.map((s) => {
      const c = color(s.slot);
      if (s.ghost) {
        return {
          type: "line" as const,
          name: s.name,
          data: s.values,
          symbol: "none",
          z: 1,
          lineStyle: { type: [5, 4], width: 2, opacity: 0.5, color: c },
          itemStyle: { color: c, opacity: 0.5 },
        };
      }
      if (spec.kind === "line") {
        return {
          type: "line" as const,
          name: s.name,
          // Only the last month gets a dot; the rest is the line.
          data: s.values.map((v, i) => (i === lastIndex ? { value: v, symbol: "circle", symbolSize: 8 } : v)),
          symbol: "none",
          connectNulls: false,
          z: 3,
          lineStyle: { width: 2, cap: "round", join: "round", color: c },
          itemStyle: { color: c, borderColor: "transparent" },
          areaStyle: spec.area ? { opacity: 0.1, color: c } : undefined,
          markLine: spec.ref
            ? {
                silent: true,
                symbol: "none",
                lineStyle: { type: [6, 4], width: 1.5, color: inks.muted },
                label: { formatter: spec.ref.label, position: "insideStartTop", color: inks.muted },
                data: [{ yAxis: spec.ref.value }],
              }
            : undefined,
        };
      }
      return {
        type: "bar" as const,
        name: s.name,
        stack: spec.stacked ? "all" : undefined,
        barMaxWidth: 24,
        data: s.values.map((v, i) => (spec.partialLast && i === lastIndex ? { value: v, itemStyle: { opacity: 0.55 } } : v)),
        itemStyle: { color: c, borderRadius: !spec.stacked || s === stackTop ? [4, 4, 0, 0] : 0 },
      };
    }),
  };
}

function DeltaText({ delta, vs }: { delta: Delta; vs: string }) {
  const Icon = delta.dir === "up" ? ArrowUpRight : delta.dir === "down" ? ArrowDownRight : ArrowRight;
  const tone = delta.tone === "good" ? "text-success" : delta.tone === "bad" ? "text-error" : "text-secondary";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 text-sm">
      <span className={`inline-flex items-center gap-1 font-semibold ${tone}`}>
        <Icon aria-hidden className="size-4" />
        {delta.text}
      </span>
      <span className="text-secondary">{vs}</span>
    </span>
  );
}

/** The keys for a graph with more than one series: a short line for a line, a square for a bar. */
type Inks = { palette: string[]; muted?: string };

function Legend({ spec, inks }: { spec: ChartSpec; inks: Inks }) {
  if (spec.series.length < 2 && !spec.ref) return null;
  return (
    <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-secondary">
      {spec.series.map((s) => (
        <li key={`${s.name}-${s.ghost ? "g" : ""}`} className="flex items-center gap-1.5">
          {spec.kind === "bar" ? (
            <span className="size-2.5 rounded-sm" style={{ background: inks.palette[s.slot] }} />
          ) : (
            <span className="w-4 border-t-2" style={{ borderColor: inks.palette[s.slot], borderTopStyle: s.ghost ? "dashed" : "solid", opacity: s.ghost ? 0.6 : 1 }} />
          )}
          {s.name}
        </li>
      ))}
      {spec.ref && (
        <li className="flex items-center gap-1.5">
          <span className="w-4" style={{ borderTop: "1.5px dashed currentColor" }} />
          {spec.ref.label.replace(/ ?100%$/, "")}
        </li>
      )}
    </ul>
  );
}

function GraphCard({ card, vs, emptyText, tableWord, inks }: { card: CardModel; vs: string; emptyText: string; tableWord: string; inks: Inks }) {
  const [asTable, setAsTable] = useState(false);
  const option = useMemo(() => optionOf(card.chart, inks), [card.chart, inks]);
  return (
    <Card className={`card-table min-w-0 ${card.wide ? "@5xl:col-span-2" : ""}`}>
      <CardBody className="flex min-w-0 flex-col gap-2 pb-0">
        <div className="flex items-center justify-between gap-3">
          <Heading level={3} size={6} id={`graph-${card.id}`}>{card.title}</Heading>
          <Button size="sm" aria-pressed={asTable} aria-describedby={`graph-${card.id}`} onClick={() => setAsTable((on) => !on)} color={asTable ? "primary" : undefined}>
            <Table2 aria-hidden />
            {tableWord}
          </Button>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
          <span className="text-3xl font-semibold tabular-nums">{card.big}</span>
          {card.delta && <DeltaText delta={card.delta} vs={vs} />}
        </div>
        <p className="text-sm text-secondary">{card.sub}</p>
        {card.empty ? (
          <p className="py-10 text-center text-secondary">{emptyText}</p>
        ) : asTable ? (
          <div className="max-h-72 overflow-auto">
            <Table size="sm">
              <caption className="sr-only">{card.title}</caption>
              <thead>
                <tr>
                  {card.table.head.map((h, i) => (
                    <th key={h} scope="col" className={i ? "text-end whitespace-nowrap" : "whitespace-nowrap"}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {card.table.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) =>
                      i ? (
                        <td key={i} className="text-end whitespace-nowrap tabular-nums">{cell}</td>
                      ) : (
                        <th key={i} scope="row" className="font-normal whitespace-nowrap">{cell}</th>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : (
          <>
            <Legend spec={card.chart} inks={inks} />
            {/* The graph fills its card and redraws when the card changes width. */}
            <div role="img" aria-labelledby={`graph-${card.id}`} className="w-full min-w-0">
              <Chart option={option} className={`w-full ${card.wide ? "h-64" : "h-56"}`} style={{ height: undefined }} />
            </div>
          </>
        )}
        {card.notes.map((n) => (
          <p key={n} className="text-sm text-secondary">{n}</p>
        ))}
      </CardBody>
      {card.links.length > 0 && (
        <footer className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-base-300 px-5 py-2.5">
          {card.links.map((l) => (
            <Link key={l.report} href={l.href} className="link link-primary inline-flex min-h-8 items-center gap-1 font-semibold no-underline hover:underline">
              {l.label}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          ))}
        </footer>
      )}
    </Card>
  );
}

/** DASH-01 (D-106): every report as a graph, in four groups. D-132: graph panels two across from 64rem of page, one below. */
export function Graphs({ trends, compare, reports }: { trends: ReportTrends; compare: boolean; reports: readonly ReportName[] }) {
  const words = useWords();
  const w = words.t.office.reports.home;
  const cards = useMemo(() => buildCards(trends, compare, words, reports), [trends, compare, words, reports]);
  const vs = w.vs(trends.range);
  const inks = useChartInks();
  return (
    <div className="@container flex flex-col gap-page">
      {(["work", "people", "money", "staff"] as const).map((section) => {
        const mine = cards.filter((c) => c.section === section);
        if (!mine.length) return null;
        return (
          <section key={section} aria-labelledby={`section-${section}`} className="flex flex-col gap-4">
            <Heading level={2} size={5} id={`section-${section}`}>{w.sections[section]}</Heading>
            <div className="grid grid-cols-1 items-start gap-4 @5xl:grid-cols-2 @5xl:gap-page">
              {mine.map((card) => (
                <GraphCard key={card.id} card={card} vs={vs} emptyText={w.empty} tableWord={w.table} inks={inks} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
