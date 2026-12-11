import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Settings2 } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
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
  const { t } = await getWords();
  const entry = await entryFor(props);
  return { title: entry ? t.shared.settingsNav.pages[entry.slug].label : t.shared.settingsNav.notFound };
}

export default async function UnbuiltSettingsPage(props: Props) {
  const entry = await entryFor(props);
  if (!entry) notFound();
  const w = (await getWords()).t.shared.settingsNav;
  const page = w.pages[entry.slug];
  return (
    <SettingsPage title={page.label}>
      <Card>
        <CardBody>
        <EmptyState
          icon={<Settings2 aria-hidden />}
          title={w.arrives(page.label, entry.sprint.toLowerCase())}
          description={
            <>
              {page.summary} {w.requirement} <span className="font-mono">{entry.req}</span>.
            </>
          }
        />
        </CardBody>
      </Card>
    </SettingsPage>
  );
}
