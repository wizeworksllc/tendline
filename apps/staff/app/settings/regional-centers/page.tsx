import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Landmark } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { listRegionalCenters } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["regional-centers"].label };
}

/** Opens the first center. With none yet, says what to do. */
export default async function RegionalCentersIndex() {
  const [first] = await listRegionalCenters();
  if (first) redirect(`/settings/regional-centers/${first.id}`);
  const { t } = await getWords();
  return (
    <Card>
        <CardBody>
      <EmptyState
        icon={<Landmark aria-hidden />}
        title={t.settings.centers.none}
        description={t.settings.centers.noneText}
        actions={<Link href="/billing/private-pay/customers" className="btn">{t.settings.centers.privatePay}</Link>}
      />
        </CardBody>
      </Card>
  );
}
