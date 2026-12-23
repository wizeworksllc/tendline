// D-131: the shared record and form page parts (`@tendline/ui/record-parts`)
// with the office app's link. A record or form page uses these and writes
// none of its own.
import type { ComponentProps } from "react";
import Link from "next/link";
import * as Parts from "@tendline/ui/record-parts";

export { FieldPair, FormActions, FormColumn, FormSection, RecordColumns, RecordHeader, type Crumb } from "@tendline/ui/record-parts";

type NoLink<T> = Omit<T, "link">;

export function PageCrumbs(props: NoLink<ComponentProps<typeof Parts.PageCrumbs>>) {
  return <Parts.PageCrumbs {...props} link={Link} />;
}

export function RecordSection(props: NoLink<ComponentProps<typeof Parts.RecordSection>>) {
  return <Parts.RecordSection {...props} link={Link} />;
}
