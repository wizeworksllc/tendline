import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Landmark } from "@tendline/ui/icons";
import { listRegionalCenters } from "./data";

export const metadata: Metadata = { title: "Regional Centers" };

/** Opens the first center. With none yet, says what to do. */
export default async function RegionalCentersIndex() {
  const [first] = await listRegionalCenters();
  if (first) redirect(`/settings/regional-centers/${first.id}`);
  return (
    <Card>
        <CardBody>
      <EmptyState
        icon={<Landmark aria-hidden />}
        title="No Regional Centers yet"
        description="Add each center the agency is vendored with. Billing worksheets need at least one."
      />
        </CardBody>
      </Card>
  );
}
