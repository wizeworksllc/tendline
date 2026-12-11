import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Settings2 } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { settingsEntry } from "@/lib/settings-nav";

interface Props {
  params: Promise<{ page: string }>;
}

/** A settings page that is not built yet. Built pages have their own route. */
const entryFor = async ({ params }: Props) => {
  const entry = settingsEntry((await params).page);
  return entry?.sprint ? entry : undefined;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await entryFor(props))?.label ?? "Not found" };
}

export default async function UnbuiltSettingsPage(props: Props) {
  const entry = await entryFor(props);
  if (!entry) notFound();
  return (
    <SettingsPage title={entry.label}>
      <Card>
        <CardBody>
        <EmptyState
          icon={<Settings2 aria-hidden />}
          title={`${entry.label} arrives in ${entry.sprint.toLowerCase()}`}
          description={
            <>
              {entry.summary} Requirement <span className="font-mono">{entry.req}</span>.
            </>
          }
        />
        </CardBody>
      </Card>
    </SettingsPage>
  );
}
