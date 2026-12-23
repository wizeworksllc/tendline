import { Card, CardBody } from "@wizeworks/silicaui-react";
import { hoursWords } from "@tendline/i18n";
import { SettingsSection } from "@tendline/ui/settings-parts";
import { SettingsPage } from "@/components/settings-page";
import { getWords } from "@/lib/lang";
import { getMyHours } from "./data";
import { HoursForm } from "./hours-form";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: hoursWords(lang).staff.mine };
}

/**
 * SCHED-03: the hours this person can work. The office books visits inside them; booking outside asks first.
 * D-132: the week is more than four fields, so it is a form on its own page, saved with its button.
 */
export default async function MyHoursPage() {
  const [hours, { lang }] = await Promise.all([getMyHours(), getWords()]);
  const w = hoursWords(lang).staff;
  return (
    <SettingsPage current="hours" title={w.mine} lede={w.mineText}>
      <SettingsSection id="hours" title={w.mine} hideTitle>
        <Card>
          <CardBody>
            <HoursForm windows={hours.windows} zone={hours.zone} />
          </CardBody>
        </Card>
      </SettingsSection>
    </SettingsPage>
  );
}
