import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { ShieldCheck } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.noAccess.title };
}

/** PLAT-01: where a page lands when the API says this person's roles can't see it. */
export default async function NoAccessPage() {
  const t = (await getWords()).t.visits.noAccess;
  return (
    <>
      <PageHeader title={t.title} />
      <Card className="mt-6">
        <CardBody>
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title={t.heading}
            description={t.text}
            actions={<Link href="/today" className="btn">{t.goToday}</Link>}
          />
        </CardBody>
      </Card>
    </>
  );
}
