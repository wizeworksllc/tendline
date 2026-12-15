import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { Briefcase, ChevronRight } from "@tendline/ui/icons";
import { getSite } from "@/lib/api";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.careers };
}

/** WEB-11: the roles the agency is hiring for, in its order. One column on a phone, two from 768 px. */
export default async function CareersPage() {
  const [site, { lang, t, terms }] = await Promise.all([getSite(), words()]);
  const roles = site.website.roles;
  const block = site.website.blocks.find((b) => b.kind === "careers");

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 sm:px-8">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{block?.title?.[lang] ?? t.careersTitle}</Heading>
          <p className="text-lg text-secondary">{block?.body?.[lang] ?? t.careersBody}</p>
        </div>
        {roles.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<Briefcase aria-hidden />} title={t.noOpenRoles} description={t.noOpenRolesText} />
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody className="px-5 py-1 sm:px-7">
              {/* Two columns only with two roles or more: one role in a two-column grid put its arrow mid-card (W07). */}
              <ul className={`grid ${roles.length > 1 ? "md:grid-cols-2 md:gap-x-12" : ""}`}>
                {roles.map((r) => (
                  <li key={r.id} className="border-t border-base-300 first:border-t-0 md:[&:nth-child(2)]:border-t-0">
                    <Link href={`/careers/${r.id}`} className="group flex min-h-20 items-start gap-3.5 py-4 text-base-content no-underline">
                      <Briefcase aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-lg font-semibold group-hover:text-primary">{r.title[lang]}</span>
                        <span className="text-secondary">{`${r.area[lang]} · ${terms.jobSchedule[r.schedule]}`}</span>
                      </span>
                      <ChevronRight aria-hidden className="mt-1 size-4.5 shrink-0 text-secondary" />
                    </Link>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        )}
      </div>
    </section>
  );
}
