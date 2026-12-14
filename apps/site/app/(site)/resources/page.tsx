import type { Metadata } from "next";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import type { ContentShelf } from "@tendline/contracts";
import { Newspaper } from "@tendline/ui/icons";
import { api, getBranding } from "@/lib/api";
import { ResourceList } from "@/components/resource-list";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.resources };
}

/**
 * CONTENT-08: the news and guides the agency posted for the public, pinned
 * first, then newest, one full-width row each.
 */
export default async function ResourcesPage() {
  const [{ lang, t, terms }, branding] = await Promise.all([words(), getBranding()]);
  const res = await api(`/public/resources?lang=${lang}`);
  if (!res.ok) throw new Error(`GET /public/resources failed with ${res.status}`);
  const { items } = (await res.json()) as ContentShelf;

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 sm:px-8">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{t.resources}</Heading>
          <p className="text-lg text-secondary">{t.resourcesLede(branding!.displayName)}</p>
        </div>
        {items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Newspaper aria-hidden />} title={t.noResources} description={t.noResourcesText} />
            </CardBody>
          </Card>
        ) : (
          <ResourceList items={items} t={t} terms={terms} lang={lang} />
        )}
      </div>
    </section>
  );
}
