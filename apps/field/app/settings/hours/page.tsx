import { Card, CardBody } from "@wizeworks/silicaui-react";
import { hoursWords } from "@tendline/i18n";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { getMyHours } from "./data";
import { HoursForm } from "./hours-form";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: hoursWords(lang).staff.mine };
}

/** SCHED-03: the hours this person can work. The office books visits inside them; booking outside asks first. */
export default async function MyHoursPage() {
  const [hours, { lang, t }] = await Promise.all([getMyHours(), getWords()]);
  const w = hoursWords(lang).staff;
  return (
    <>
      <AppBar start={<BackLink href="/settings" label={t.settings.back} />} title={w.mine} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.mineText}</p>
        <Card>
          <CardBody>
            <HoursForm windows={hours.windows} zone={hours.zone} />
          </CardBody>
        </Card>
      </main>
    </>
  );
}
