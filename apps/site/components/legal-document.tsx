import { notFound } from "next/navigation";
import { Card, CardBody, Heading, Prose } from "@wizeworks/silicaui-react";
import type { SiteWords } from "@tendline/i18n";
import { getBranding, getSite, requestHost } from "@/lib/api";

type LegalFacts = Parameters<SiteWords["privacyPage"]>[0];
type LegalPage = ReturnType<SiteWords["privacyPage"]>;

/** WEB-02, WEB-07: what the legal pages name, from this agency's settings. */
export async function legalFacts(): Promise<LegalFacts> {
  const [branding, site, host] = await Promise.all([getBranding(), getSite(), requestHost()]);
  if (!branding) notFound();
  return {
    agency: site.legalName ?? branding.displayName,
    phone: site.mainPhone,
    // WEB-07: the address the public writes to, when the agency set one.
    email: site.website.publicEmail ?? branding.supportEmail,
    crisisLine: branding.crisisLineNumber,
    address: site.mailingAddress,
    host,
  };
}

/**
 * WEB-02: a privacy policy or terms of use. A short summary first, then the
 * sections in a readable column; on a wide screen the section list sits beside it.
 */
export function LegalDocument({ title, page, t }: { title: string; page: LegalPage; t: SiteWords }) {
  const sections = Object.entries(page.sections);
  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl items-start gap-12 px-5 sm:px-8">
        <article className="flex min-w-0 max-w-3xl flex-1 flex-col gap-7">
          <div className="flex flex-col gap-2.5">
            <Heading level={1}>{title}</Heading>
            <p className="text-lg text-secondary">{page.lede}</p>
            <p className="text-sm text-secondary">{page.effective}</p>
          </div>
          <Card>
            <CardBody className="gap-2.5">
              <Heading level={2} size={5}>{t.inShort}</Heading>
              <ul className="flex list-disc flex-col gap-1.5 pl-5">
                {page.summary.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </CardBody>
          </Card>
          <Prose>
            {sections.map(([id, s]) => (
              <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
                <h2 id={`${id}-title`}>{s.title}</h2>
                {s.body.map((block, i) =>
                  typeof block === "string" ? (
                    <p key={i}>{block}</p>
                  ) : (
                    <ul key={i}>{block.map((item) => <li key={item}>{item}</li>)}</ul>
                  ),
                )}
              </section>
            ))}
          </Prose>
        </article>
        <nav aria-label={t.onThisPage} className="sticky top-6 hidden w-60 shrink-0 flex-col gap-2 lg:flex">
          <Heading level={2} size={5}>{t.onThisPage}</Heading>
          <ol className="flex flex-col text-sm">
            {sections.map(([id, s]) => (
              <li key={id}>
                <a href={`#${id}`} className="flex min-h-9 items-center text-secondary hover:text-base-content">{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  );
}
