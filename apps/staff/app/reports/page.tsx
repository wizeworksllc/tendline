import type { Metadata } from "next";
import { reportsFor, TREND_RANGES, type ReportLook, type ReportName } from "@tendline/contracts";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getTrends } from "./data";
import { Graphs } from "./home/graphs";
import type { ActLine } from "@/components/act-list";
import { HomeTodo, todoAll, todoFrom } from "@/components/home-parts";
import { RangeBar } from "./home/range-bar";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.office.reports.title };
}

/** The report a "Needs a look" line opens, and where. */
const LOOK_REPORT: Record<ReportLook["kind"], ReportName> = {
  authorizations: "authorizations",
  credentials: "credentials",
  deadlines: "deadlines",
  billing_missing: "billing",
  billing_short: "billing",
  supervision: "supervision",
};

/**
 * DASH-01 (D-106): the Reports home. What needs a look, then a graph for each
 * report over the range chosen, each linking to the report behind it.
 * D-132: what needs a look is To do, first, each line with its one button.
 */
export default async function ReportsHome({ searchParams }: Props) {
  const sp = await searchParams;
  const range = TREND_RANGES.find((n) => String(n) === sp.months) ?? TREND_RANGES[0];
  const compare = sp.compare !== "off";
  const [{ t, terms, f }, me, trends] = await Promise.all([getWords(), currentUser(), getTrends(range)]);
  const reports = reportsFor(me?.roles ?? []);
  const w = t.office.reports.home;
  const lines: ActLine[] = trends.look
    .filter((x) => reports.includes(LOOK_REPORT[x.kind]))
    .map((x) => {
      const report = LOOK_REPORT[x.kind];
      const base = { key: x.kind, label: terms.reportShort[report], act: w.look.see };
      switch (x.kind) {
        case "authorizations":
          return { ...base, label: terms.report.authorizations, text: w.look.authorizations(x.count, x.days), href: `/reports/authorizations?days=${x.days}` };
        case "credentials":
          return { ...base, text: w.look.credentials(x.count), href: "/reports/credentials" };
        case "deadlines":
          return { ...base, text: w.look.deadlines(x.count), href: "/reports/deadlines" };
        case "billing_missing":
          return { ...base, text: w.look.billingMissing(x.count), href: "/reports/billing" };
        case "billing_short":
          return { ...base, text: w.look.billingShort(x.count, f.month(x.month)), href: "/reports/billing" };
        case "supervision":
          return { ...base, text: w.look.supervision(x.count, f.month(x.month)), href: `/reports/supervision?month=${x.month}` };
      }
    });
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return (
    <>
      <HomeTodo
        items={todoFrom(lines, () => "warning")}
        total={lines.length}
        allHref={todoAll("/reports", { months: one(sp.months), compare: one(sp.compare) })}
        expanded={sp.todo === "all"}
        words={t.shared.home}
      />
      <RangeBar range={range} from={trends.now.from} to={trends.now.to} compare={compare} />
      <Graphs trends={trends} compare={compare} reports={reports} />
      <p className="text-sm text-secondary">{w.footnote}</p>
    </>
  );
}
