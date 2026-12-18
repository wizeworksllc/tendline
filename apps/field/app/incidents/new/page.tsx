import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { getOptions } from "../data";
import { ReportForm } from "./report-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.incidents.reportTitle };
}

/** QA-01: report an incident from the consultant app. The day and time start as now. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const [options, { t }] = await Promise.all([getOptions(), getWords()]);
  const client = (await searchParams).client;
  return (
    <>
      <AppBar start={<BackLink href="/incidents" label={t.incidents.back} />} title={t.incidents.reportTitle} />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:max-w-3xl md:gap-5`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{t.incidents.reportText}</p>
        <ReportForm options={options} clientId={options.clients.some((c) => c.id === client) ? client! : ""} />
      </main>
    </>
  );
}
