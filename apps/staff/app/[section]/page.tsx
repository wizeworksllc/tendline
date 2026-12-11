import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { navText } from "@tendline/i18n";
import { PageHeader } from "@/components/page-header";
import { navEntry } from "@/lib/nav";

interface Props {
  params: Promise<{ section: string }>;
}

/** A menu item whose screen is not built yet. "today" has its own page. */
const entryFor = async ({ params }: Props) => {
  const entry = navEntry((await params).section);
  return entry && entry.id !== "today" ? entry : undefined;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const entry = await entryFor(props);
  return { title: entry ? navText(entry.labelKey, "en") : "Not found" };
}

export default async function SectionPage(props: Props) {
  const entry = await entryFor(props);
  if (!entry) notFound();
  const Icon = entry.icon;
  const title = navText(entry.labelKey, "en");
  return (
    <>
      <PageHeader title={title} />
      <Card className="mt-6">
        <CardBody>
        <EmptyState
          icon={<Icon aria-hidden />}
          title={`${title} arrives in ${entry.sprint.toLowerCase()}`}
          description={
            <>
              {entry.summary} Requirement <span className="font-mono">{entry.req}</span>.
            </>
          }
        />
        </CardBody>
      </Card>
    </>
  );
}
