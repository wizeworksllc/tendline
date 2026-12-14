import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";

/**
 * A term and value list on a card, for record details (layout.md, Key and value lists).
 *
 * - `auto` (the default): it reads its own width. In a narrow card each label sits above its value
 *   (Silica's stack layout); in a wider one a label takes at most 45% of the row and wraps, so a long
 *   label (Spanish runs longer, NAV-12) never squeezes the value. The row's line runs unbroken from the
 *   label to the value: no column gap, the value padded instead.
 * - `stack`: always a label above its value, at every width. A page whose lists sit side by side in
 *   columns of different widths (the client record) uses it, so every list on the page reads the same.
 */
export function Definitions({ rows, layout = "auto" }: { rows: [string, React.ReactNode][]; layout?: "auto" | "stack" }) {
  return (
    <Card>
      <CardBody className="@container">
        <MetadataList layout={layout === "stack" ? "stack" : "row"} className={layout === "stack" ? undefined : STACK_WHEN_NARROW}>
          {rows.map(([term, value]) => (
            <MetadataItem key={term} label={term}>
              {value}
            </MetadataItem>
          ))}
        </MetadataList>
      </CardBody>
    </Card>
  );
}

const STACK_WHEN_NARROW =
  "grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-0 [&>dd]:ps-4 @max-md:grid-cols-1 @max-md:[&>dt]:border-b-0 @max-md:[&>dt]:pb-0.5 @max-md:[&>dt]:font-semibold @max-md:[&>dd]:ps-0 @max-md:[&>dd]:pt-0 @max-md:[&>dd]:text-start @max-md:[&>dd>*]:items-start @max-md:[&>dd>*]:text-start";

export const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-secondary">{children}</span>;

/** An empty value with a short hint under it: "None", then why or how to fill it, small and muted. Never a long right-aligned paragraph. */
export const EmptyWithHint = ({ value, hint }: { value: string; hint: string }) => (
  <span className="flex flex-col gap-0.5">
    <span className="text-secondary">{value}</span>
    <span className="text-sm text-secondary">{hint}</span>
  </span>
);
