import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { ChangeLockCode } from "@tendline/ui/auth";
import { SettingsSection, Used } from "@tendline/ui/settings-parts";
import { SettingsPage } from "@/components/settings-page";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.security };
}

/**
 * PLAT-01: two-step sign-in, always on, and the app lock code, kept only on this device.
 * D-132: two sections: sign-in as a value (always on, so no Edit), and the lock code with its own change.
 */
export default async function SecurityPage() {
  const [me, { lang, t }] = await Promise.all([signedIn(), getWords()]);
  const w = t.settings;
  return (
    <SettingsPage current="security" title={w.security} lede={w.securityText}>
      <SettingsSection id="sign-in" title={w.signIn}>
        <Card>
          <CardBody>
            <MetadataList>
              <MetadataItem label={w.twoStep}>
                <Used value={<StateLabel text={w.on} tone="ok" />} where={t.me.twoStepText} />
              </MetadataItem>
            </MetadataList>
          </CardBody>
        </Card>
      </SettingsSection>
      <SettingsSection id="lock-code" title={t.me.lockCode} lede={t.me.lockCodeText}>
        <Card>
          <CardBody>
            <ChangeLockCode lang={lang} userId={me.id} />
          </CardBody>
        </Card>
      </SettingsSection>
    </SettingsPage>
  );
}
