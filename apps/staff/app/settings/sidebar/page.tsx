import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Card, CardBody, EmptyState, Heading, Kbd, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { MAX_PINS } from "@tendline/contracts";
import { Pin } from "@tendline/ui/icons";
import { PinButton } from "@/components/pin-button";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { setShowPinned } from "@/app/me-actions";
import { getPins, getPreferences } from "@/lib/api";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.sidebar.label };
}

/** NAV-05, NAV-08: the person's own sidebar. Kept on their account, so it follows them to every device. */
export default async function SidebarSettingsPage() {
  const [prefs, pins, { t, terms }] = await Promise.all([getPreferences(), getPins(), getWords()]);
  const w = t.settings.sidebar;
  return (
    <SettingsPage title={t.shared.settingsNav.pages.sidebar.label} description={w.lede}>
      <section aria-labelledby="pins" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={5} id="pins">{w.pinned}</Heading>
          <p className="text-secondary">{w.pinnedText(MAX_PINS)}</p>
        </div>
        <Card>
          <CardBody className="gap-4">
            <RuleSwitch label={w.showPinned} description={w.showPinnedText} on={prefs.showPinned} action={setShowPinned} />
          </CardBody>
        </Card>
        {pins.length ? (
          <Card>
            <List>
              {pins.map((p) => (
                <ListRow key={p.clientId} className="items-center gap-3">
                  <Avatar size="sm" aria-hidden>{p.initials}</Avatar>
                  <ListColGrow className="flex min-w-0 flex-col">
                    <Link href={`/individuals/${p.clientId}`} className="link link-hover font-semibold">{p.initials}</Link>
                    <span className="text-sm text-secondary">{p.services.map((s) => terms.service[s]).join(", ")}</span>
                  </ListColGrow>
                  <PinButton clientId={p.clientId} pinned size="sm" />
                </ListRow>
              ))}
            </List>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Pin aria-hidden />} title={w.noPins} description={w.noPinsText} />
            </CardBody>
          </Card>
        )}
        <p className="text-secondary">{w.count(pins.length, MAX_PINS)}</p>
      </section>

      <section aria-labelledby="collapse" className="flex flex-col gap-1">
        <Heading level={2} size={5} id="collapse">{w.collapse}</Heading>
        <p className="text-secondary">
          {w.collapseText} <Kbd size="sm">Ctrl</Kbd> + <Kbd size="sm">[</Kbd>. {w.collapseKept}
        </p>
      </section>
    </SettingsPage>
  );
}
