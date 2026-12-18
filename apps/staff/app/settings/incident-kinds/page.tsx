import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import { roleCan } from "@tendline/contracts";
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
    <SettingsPage title={t.shared.settingsNav.pages["incident-kinds"].label} description={t.shared.settingsNav.pages["incident-kinds"].summary}>
      <section aria-labelledby="kinds-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p id="kinds-title" className="max-w-prose text-secondary">{w.lede}</p>
          <KindDialog />
        </div>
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
                <tr key={k.id}>
                  <th scope="row" className="font-normal">{kindName(k, "en", terms)}</th>
                  <td data-label={w.colSpanish}>{k.code ? <span className="text-secondary">{w.builtIn}</span> : (k.name?.es ?? <span className="text-secondary">{kindName(k, lang, terms)}</span>)}</td>
                  <td>{k.active ? <StateLabel text={w.shown} tone="ok" /> : <StateLabel text={w.hidden} tone="muted" />}</td>
                  <td className="w-px whitespace-nowrap text-end">
                    <span className="inline-flex items-start gap-1">
                      {!k.code && <KindDialog kind={k} />}
                      <KindToggle kind={k} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </section>
    </SettingsPage>
  );
}
