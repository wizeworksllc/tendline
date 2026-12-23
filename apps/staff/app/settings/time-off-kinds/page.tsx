import type { Metadata } from "next";
import { Card, Table } from "@wizeworks/silicaui-react";
import { roleCan } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { RowChevron, SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getTimeOffKinds } from "./data";
import { AddTimeOffKindDialog, EditTimeOffKindDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["time-off-kinds"].label };
}

/** PTO-01 (D-74): the kinds of time off staff can ask for, and whether and how each is paid. */
export default async function TimeOffKindsPage() {
  const [kinds, user, { lang, t }] = await Promise.all([getTimeOffKinds(), currentUser(), getWords()]);
  const w = hoursWords(lang).offKinds;
  const edit = roleCan(user?.roles ?? [], "settings", "write");
  return (
    <SettingsPage title={t.shared.settingsNav.pages["time-off-kinds"].label} description={w.lede}>
      <SettingsSection id="kinds" title={t.shared.settingsNav.pages["time-off-kinds"].label} hideTitle actions={edit ? <AddTimeOffKindDialog /> : undefined}>
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.name}</th>
                <th scope="col">{w.paid}</th>
                <th scope="col">{w.code}</th>
                <th scope="col">{w.state}</th>
                {edit && <th scope="col" className="w-px @max-xl:hidden"><span className="sr-only">{t.common.edit}</span></th>}
              </tr>
            </thead>
            <tbody>
              {kinds.map((k) => (
                <tr key={k.id} className={`${edit ? "row-link-host" : ""} ${k.active ? "" : "text-secondary"}`}>
                  <th scope="row" className="font-semibold">{edit ? <EditTimeOffKindDialog kind={k} /> : timeOffKindName(k, lang)}</th>
                  <td data-label={w.paid}>{k.paid ? w.paidOptions.yes : w.paidOptions.no}</td>
                  <td data-label={w.code} className="font-mono">{k.earningCode ?? "–"}</td>
                  <td><StateLabel text={k.active ? w.on : w.off} tone={k.active ? "ok" : "muted"} /></td>
                  {edit && <RowChevron />}
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </SettingsSection>
    </SettingsPage>
  );
}
