import { Alert, AlertContent, AlertDescription, AlertTitle } from "@wizeworks/silicaui-react";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getVerification } from "../visit-verification/data";
import { getCustomerChoices, getFacilities } from "./data";
import { AddFacilityDialog } from "./dialogs";
import { FacilitiesTable } from "./facilities-table";

/** VISIT-10: every facility in a table, the open one's details and sessions below it (D-25). */
export default async function FacilitiesLayout({ children }: { children: React.ReactNode }) {
  const [{ items }, customers, { rules }, { t }] = await Promise.all([getFacilities(), getCustomerChoices(), getVerification(), getWords()]);
  const w = t.settings.facilities;
  const radius = rules.checkInRadiusMeters;
  const unmapped = items.filter((f) => f.active && !f.mapped).length;
  return (
    <SettingsPage
      title={t.shared.settingsNav.pages.facilities.label}
      description={w.lede}
      actions={<AddFacilityDialog customers={customers} radius={radius} />}
    >
      {unmapped > 0 && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{w.unmapped(unmapped)}</AlertTitle>
            <AlertDescription>{w.unmappedText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {items.length > 0 && <FacilitiesTable items={items} radius={radius} />}
      {children}
    </SettingsPage>
  );
}
