import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";

/** A label and its value; false for a fact this record does not have. */
export type FactRow = [label: string, value: React.ReactNode] | false;

/** Each row's line runs unbroken from the label to its value, as in the office. */
export const FACT_LINES = "gap-x-0 [&>dd]:ps-4";

/** D-161: the facts beside a record's lists: the label at the left, its value at the right end. */
export function Facts({ rows, children }: { rows: FactRow[]; children?: React.ReactNode }) {
  return (
    <Card>
      <CardBody className="gap-3 py-3">
        <MetadataList className={FACT_LINES}>
          {rows.filter((r) => r !== false).map(([label, value]) => (
            <MetadataItem key={label} label={label}>{value}</MetadataItem>
          ))}
        </MetadataList>
        {children}
      </CardBody>
    </Card>
  );
}
