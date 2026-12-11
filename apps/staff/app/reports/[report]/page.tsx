import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { REPORTS, type ReportName } from "@tendline/contracts";
import { getWords } from "@/lib/lang";
import { getReport, reportQuery } from "../data";
import { AuthorizationsView } from "../views/authorizations";
import { BillingView } from "../views/billing";
import { CredentialsView } from "../views/credentials";
import { CrisisView } from "../views/crisis";
import { HoursView } from "../views/hours";
import { ReferralsView } from "../views/referrals";
import { TrainingView } from "../views/training";
import { VerificationView } from "../views/verification";

type Props = { params: Promise<{ report: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const known = (name: string): name is ReportName => (REPORTS as readonly string[]).includes(name);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ report }, { t, terms }] = await Promise.all([params, getWords()]);
  return { title: known(report) ? terms.report[report] : t.office.reports.title };
}

/** DASH-01 to DASH-04: one report, with its filters from the address. */
export default async function ReportPage({ params, searchParams }: Props) {
  const { report } = await params;
  if (!known(report)) notFound();
  const query = reportQuery(report, await searchParams);
  switch (report) {
    case "hours":
      return <HoursView r={await getReport("hours", query)} query={query} />;
    case "verification":
      return <VerificationView r={await getReport("verification", query)} query={query} />;
    case "referrals":
      return <ReferralsView r={await getReport("referrals", query)} query={query} />;
    case "authorizations":
      return <AuthorizationsView r={await getReport("authorizations", query)} query={query} />;
    case "billing":
      return <BillingView r={await getReport("billing", query)} query={query} />;
    case "crisis":
      return <CrisisView r={await getReport("crisis", query)} query={query} />;
    case "credentials":
      return <CredentialsView r={await getReport("credentials", query)} query={query} />;
    case "training":
      return <TrainingView r={await getReport("training", query)} query={query} />;
  }
}
