import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Building2 } from "@tendline/ui/icons";
import { getFacilities } from "./data";

export const metadata: Metadata = { title: "Facilities" };

/** Opens the first facility. With none yet, says what to do. */
export default async function FacilitiesIndex() {
  const [first] = (await getFacilities()).items;
  if (first) redirect(`/settings/facilities/${first.id}`);
  return (
    <Card>
      <CardBody>
        <EmptyState
          size="sm"
          icon={<Building2 aria-hidden />}
          title="No facilities yet"
          description="Add each group home, day program or supported living site where clients get visits or staff get training. Then name it on the client and when you book."
        />
      </CardBody>
    </Card>
  );
}
