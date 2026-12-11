import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Building2 } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";
import { getFacilities } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.facilities.label };
}

/** Opens the first facility. With none yet, says what to do. */
export default async function FacilitiesIndex() {
  const [first] = (await getFacilities()).items;
  if (first) redirect(`/settings/facilities/${first.id}`);
  const { t } = await getWords();
  return (
    <Card>
      <CardBody>
        <EmptyState
          size="sm"
          icon={<Building2 aria-hidden />}
          title={t.settings.facilities.none}
          description={t.settings.facilities.noneText}
        />
      </CardBody>
    </Card>
  );
}
