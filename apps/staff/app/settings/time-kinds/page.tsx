import type { Metadata } from "next";
import { Card, Table } from "@wizeworks/silicaui-react";
import { roleCan } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getTimeKinds } from "./data";
import { AddTimeKindDialog, EditTimeKindDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["time-kinds"].label };
}

/** TIME-01 (D-70): the kinds of work staff log outside visits, and the earning code each is paid under. */
export default async function TimeKindsPage() {
  const [kinds, user, { lang, t }] = await Promise.all([getTimeKinds(), currentUser(), getWords()]);
  const w = hoursWords(lang).kinds;
  const edit = roleCan(user?.roles ?? [], "settings", "write");
  return (
    <SettingsPage title={t.shared.settingsNav.pages["time-kinds"].label} description={w.lede} actions={edit ? <AddTimeKindDialog /> : undefined}>
      <Card>
        <Table size="sm" stack="md">
          <thead>
            <tr>
              <th scope="col">{w.name}</th>
              <th scope="col">{w.code}</th>
              <th scope="col">{w.state}</th>
              {edit && <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th>}
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => (
              <tr key={k.id} className={k.active ? undefined : "text-secondary"}>
                <th scope="row" className="font-semibold">{timeKindName(k, lang)}</th>
                <td data-label={w.code} className="font-mono">{k.earningCode}</td>
                <td data-label={w.state}><StateLabel text={k.active ? w.on : w.off} tone={k.active ? "ok" : "muted"} /></td>
                {edit && (
                  <td className="w-px whitespace-nowrap text-end">
                    <EditTimeKindDialog kind={k} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </SettingsPage>
  );
}
