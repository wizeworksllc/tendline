import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { CircleCheck } from "@tendline/ui/icons";
import { dueText } from "@/lib/format";
import { words } from "@/lib/lang";
import { SENT_COOKIE, type SentReferral } from "@/lib/referral";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.sentTitle };
}

/** REF-01: the referral arrived. Its reference and when the reply is due; never the person's name. */
export default async function ReferralSent() {
  const raw = (await cookies()).get(SENT_COOKIE)?.value;
  const sent = raw ? (JSON.parse(raw) as SentReferral) : null;
  if (!sent?.reference) redirect("/referral");
  const { t, lang } = await words();
  const rows: [string, React.ReactNode][] = [
    [t.sentReference, <span key="r" className="font-mono text-xl font-semibold tracking-wide">{sent.reference}</span>],
    [t.sentReplyBy, dueText(sent.respondBy, lang)],
    ...(sent.email ? [[t.sentReplyTo, <span key="e" className="break-all">{sent.email}</span>] as [string, React.ReactNode]] : []),
  ];
  return (
    <section className="py-10 sm:py-16">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 sm:px-8">
        <Card>
          <CardBody className="gap-5 p-6 sm:p-10">
            <div className="flex flex-col gap-3">
              <span className="grid size-12 place-items-center rounded-full bg-success/15">
                <CircleCheck aria-hidden className="size-7 text-success" />
              </span>
              <Heading level={1} size={2}>{t.sentTitle}</Heading>
              <p className="text-lg text-secondary">{t.sentLede}</p>
            </div>
            <dl className="grid gap-x-6 gap-y-3 rounded-box bg-base-200 p-5 sm:grid-cols-[auto_1fr] sm:items-baseline">
              {rows.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-sm text-secondary">{label}</dt>
                  <dd className="-mt-2 font-medium sm:mt-0">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-secondary">{t.sentAddMore}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/referral" className="btn btn-primary">{t.sendAnother}</Link>
              <Link href="/" className="btn">{t.backHome}</Link>
            </div>
          </CardBody>
        </Card>
        <div className="flex flex-col gap-2.5 px-1">
          <Heading level={2} size={5}>{t.nextTitle}</Heading>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-secondary">
            {t.nextSteps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
      </div>
    </section>
  );
}
