import { Alert, AlertContent, AlertDescription, AlertTitle } from "@wizeworks/silicaui-react";
import { SettingsPage } from "@/components/settings/settings-page";
import { getVerification } from "../visit-verification/data";
import { getCustomerChoices, getFacilities } from "./data";
import { AddFacilityDialog } from "./dialogs";
import { FacilitiesTable } from "./facilities-table";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** VISIT-10: every facility in a table, the open one's details and sessions below it (D-25). */
export default async function FacilitiesLayout({ children }: { children: React.ReactNode }) {
  const [{ items }, customers, { rules }] = await Promise.all([getFacilities(), getCustomerChoices(), getVerification()]);
  const radius = rules.checkInRadiusMeters;
  const unmapped = items.filter((f) => f.active && !f.mapped).length;
  return (
    <SettingsPage
      title="Facilities"
      description="Group homes, day programs and supported living sites. A visit or a session at one checks in with no client card: the phone's location is checked against the facility's address."
      actions={<AddFacilityDialog customers={customers} radius={radius} />}
    >
      {unmapped > 0 && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{plural(unmapped, "address", "addresses")} not found on the map</AlertTitle>
            <AlertDescription>Check-ins there are flagged, because the location can't be checked. Correct the street, city or ZIP code.</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {items.length > 0 && <FacilitiesTable items={items} radius={radius} />}
      {children}
    </SettingsPage>
  );
}
