import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@wizeworks/silicaui-react";
import { PageHeader } from "@tendline/ui/page-header";
import { getWords } from "@/lib/lang";
import { kindName } from "@/lib/incidents";
import { minutesBetween } from "../../special-card";
import { getIncident, getWritten } from "../../data";
import { WrittenForm } from "../../written-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.quality.special.title };
}

/**
 * D-102 part 2: the written special incident report, for Owner and Operations.
 * The answers start from the incident and stay on the report; Copy answers
 * gives them in English for a center's online form, and Download PDF gives the
 * report to fax or upload. The address holds the incident's ID only.
 */
export default async function SpecialReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = await getIncident(id);
  const view = incident?.special ? await getWritten(incident.special.id) : null;
  if (!incident || !view) notFound();
  const { lang, t: words, terms, f } = await getWords();
  const t = words.quality.special;
  const kind = kindName(incident.kind, lang, terms);
  const when = (x: { day: string; time: string }) => f.label(f.dayTime(x, view.now.day));
  const sentTo = view.sent ? view.centers.filter((c) => view.sent!.to.includes(c.id)) : view.centers;
  const centers = new Intl.ListFormat(lang, { type: "conjunction" }).format(sentTo.map((c) => c.name));
  const lede = view.sent
    ? t.report.sentTo(view.records.client.name, centers, when(view.sent.at))
    : t.report.due(view.records.client.name, centers, when(view.writtenDue), t.left(minutesBetween(view.now, view.writtenDue)));

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/incidents">{words.quality.incidents.title}</Link></li>
        <li><Link href={`/incidents/${incident.id}`}>{kind}</Link></li>
        <li><span aria-current="page">{t.title}</span></li>
      </Breadcrumb>
      <PageHeader title={t.title} description={lede} />
      <WrittenForm view={view} pdfHref={`/incidents/${incident.id}/special-report/pdf`} />
    </div>
  );
}
