import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Card, CardBody, EmptyState, Kbd, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { MAX_PINS } from "@tendline/contracts";
import { Pin } from "@tendline/ui/icons";
import { PinButton } from "@/components/pin-button";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { setShowPinned } from "@/app/me-actions";
import { getPins, getPreferences } from "@/lib/api";
import { words } from "@/lib/words";

export const metadata: Metadata = { title: "Sidebar" };

/** NAV-05, NAV-08: the person's own sidebar. Kept on their account, so it follows them to every device. */
export default async function SidebarSettingsPage() {
  const [prefs, pins] = await Promise.all([getPreferences(), getPins()]);
  return (
    <SettingsPage title="Sidebar" description="Your own sidebar. These choices follow you to every computer you sign in on.">
      <section aria-labelledby="pins" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="pins">Pinned clients</h2>
          <p className="text-secondary">
            Up to {MAX_PINS} clients you open often. The sidebar shows their initials and services, never their names. Pin a client from their record.
          </p>
        </div>
        <Card>
          <CardBody className="gap-4">
            <RuleSwitch
              label="Show pinned clients"
              description="Turn this off to hide the section. Your pins are kept."
              on={prefs.showPinned}
              action={setShowPinned}
            />
          </CardBody>
        </Card>
        {pins.length ? (
          <Card>
            <List>
              {pins.map((p) => (
                <ListRow key={p.clientId} className="items-center gap-3">
                  <Avatar size="sm" aria-hidden>{p.initials}</Avatar>
                  <ListColGrow className="flex min-w-0 flex-col">
                    <Link href={`/clients/${p.clientId}`} className="link link-hover font-semibold">{p.initials}</Link>
                    <span className="text-sm text-secondary">{p.services.map((s) => words.service[s]).join(", ")}</span>
                  </ListColGrow>
                  <PinButton clientId={p.clientId} pinned size="sm" />
                </ListRow>
              ))}
            </List>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<Pin aria-hidden />} title="No pinned clients" description="Open a client's record and choose Pin to sidebar." />
            </CardBody>
          </Card>
        )}
        <p className="text-secondary">
          {pins.length} of {MAX_PINS} pinned. A client who is discharged or leaves your caseload drops off the sidebar.
        </p>
      </section>

      <section aria-labelledby="collapse" className="flex flex-col gap-1">
        <h2 id="collapse">Collapse</h2>
        <p className="text-secondary">
          Narrow the sidebar to icons with the button at its top, or press <Kbd size="sm">Ctrl</Kbd> + <Kbd size="sm">[</Kbd>. Your choice is kept.
        </p>
      </section>
    </SettingsPage>
  );
}
