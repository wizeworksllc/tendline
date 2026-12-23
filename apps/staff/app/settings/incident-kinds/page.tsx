import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import { roleCan } from "@tendline/contracts";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { incidentKinds } from "@/app/incidents/data";
import { getWords } from "@/lib/lang";
import { kindName } from "@/lib/incidents";
import { currentUser } from "@/lib/session";
import { KindDialog, KindToggle } from "./kind-controls";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["incident-kinds"].label };
}

/** QA-01: the agency's incident kinds. The eight it starts with keep the screens' words; the agency hides any and adds its own. */
export default async function IncidentKindsPage() {
  const [{ lang, t, terms }, me] = await Promise.all([getWords(), currentUser()]);
  if (!roleCan(me?.roles ?? [], "settings", "write")) notFound();
  const kinds = await incidentKinds();
  const w = t.quality.kinds;
  return (
    <SettingsPage title={t.shared.settingsNav.pages["incident-kinds"].label} description={w.lede}>
      <SettingsSection id="kinds" title={t.shared.settingsNav.pages["incident-kinds"].label} hideTitle actions={<KindDialog />}>
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.colName}</th>
                <th scope="col">{w.colSpanish}</th>
                <th scope="col">{w.colState}</th>
                <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              {kinds.map((k) => (
                <tr key={k.id} className={k.code ? undefined : "row-link-host"}>
                  <th scope="row" className="font-semibold">{k.code ? kindName(k, "en", terms) : <KindDialog kind={k} label={kindName(k, "en", terms)} />}</th>
                  <td data-label={w.colSpanish}>{k.code ? <span className="text-secondary">{w.builtIn}</span> : (k.name?.es ?? <span className="text-secondary">{kindName(k, lang, terms)}</span>)}</td>
                  <td>{k.active ? <StateLabel text={w.shown} tone="ok" /> : <StateLabel text={w.hidden} tone="muted" />}</td>
                  <td className="w-px whitespace-nowrap text-end">
                    <KindToggle kind={k} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </SettingsSection>
    </SettingsPage>
  );
}
