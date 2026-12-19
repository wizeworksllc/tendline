import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { ChangeLockCode } from "@tendline/ui/auth";
import { Lock, ShieldCheck } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.security };
}

/** PLAT-01: two-step sign-in, always on, and the app lock code, kept only on this device. */
export default async function SecurityPage() {
  const [me, { lang, t }] = await Promise.all([signedIn(), getWords()]);
  return (
    <>
      <AppBar start={<BackLink href="/settings" label={t.settings.back} />} title={t.settings.security} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <Card>
          <CardBody className="flex-row items-start gap-3">
            <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
            <div className="flex flex-col gap-0.5">
              <Heading level={2} size={6}>{t.me.twoStepOn}</Heading>
              <span className="text-sm text-secondary">{t.me.twoStepText}</span>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="gap-3">
            <div className="flex items-start gap-3">
              <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <div className="flex flex-col gap-0.5">
                <Heading level={2} size={6}>{t.me.lockCode}</Heading>
                <span className="text-sm text-secondary">{t.me.lockCodeText}</span>
              </div>
            </div>
            <ChangeLockCode lang={lang} userId={me.id} />
          </CardBody>
        </Card>
      </main>
    </>
  );
}
