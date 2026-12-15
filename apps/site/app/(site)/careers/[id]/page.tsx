import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { Mail, PhoneCall } from "@tendline/ui/icons";
import { getSite } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ id }, site, { lang }] = await Promise.all([params, getSite(), words()]);
  const role = site.website.roles.find((r) => r.id === id);
  return role ? { title: role.title[lang] } : {};
}

/**
 * WEB-11: one open role and how to apply: the role's own email or link, else
 * the agency's public email, else its main phone. Tendline keeps no applications.
 */
export default async function RolePage({ params }: Params) {
  const [{ id }, site, { lang, t, terms }] = await Promise.all([params, getSite(), words()]);
  const role = site.website.roles.find((r) => r.id === id);
  if (!role) notFound();
  const email = role.applyEmail ?? (role.applyUrl ? null : site.website.publicEmail);
  const phone = !role.applyUrl && !email ? site.mainPhone : null;

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 sm:px-8">
        <Breadcrumb aria-label={t.careers} className="text-sm">
          <li>
            <Link href="/careers">{t.careers}</Link>
          </li>
          <li>
            <span aria-current="page">{role.title[lang]}</span>
          </li>
        </Breadcrumb>
        <div className="flex max-w-3xl flex-col gap-2.5">
          <Heading level={1}>{role.title[lang]}</Heading>
          <p className="text-lg text-secondary">{`${role.area[lang]} · ${terms.jobSchedule[role.schedule]}`}</p>
        </div>
        <div className="flex flex-wrap items-start gap-8">
          <div className="flex max-w-3xl flex-[2_1_30rem] flex-col gap-4 text-lg">
            {role.description[lang].split(/\n\s*\n/).map((para, i) => (
              <p key={i} className="whitespace-pre-line">{para}</p>
            ))}
          </div>
          <Card className="flex-[1_1_18rem]">
            <CardBody className="items-start gap-3">
              <Heading level={2} size={4}>{t.howToApply}</Heading>
              {email && (
                <>
                  <a href={`mailto:${email}`} className="btn btn-primary">
                    <Mail aria-hidden className="size-4" />
                    {t.applyEmailButton}
                  </a>
                  <p className="text-sm text-secondary break-all">{`${t.applyByEmail} ${email}`}</p>
                </>
              )}
              {role.applyUrl && (
                <a href={role.applyUrl} rel="noopener" className="btn btn-primary">{t.applyOnline}</a>
              )}
              {phone && (
                <>
                  <a href={telHref(phone)} className="btn btn-primary">
                    <PhoneCall aria-hidden className="size-4" />
                    {t.applyPhoneButton}
                  </a>
                  <p className="text-sm text-secondary">{t.applyPhoneLine(phone)}</p>
                </>
              )}
            </CardBody>
          </Card>
        </div>
        <Link href="/careers" className="link link-hover inline-flex min-h-11 items-center self-start font-semibold text-primary">
          {t.allOpenRoles}
        </Link>
      </div>
    </section>
  );
}
