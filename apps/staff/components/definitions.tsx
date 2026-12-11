import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";

/**
 * A term and value list on a card, for record details. It reads its own width:
 * in a narrow card each label sits above its value (Silica's stack layout),
 * and in a wider one a label takes at most 45% of the row and wraps, so a long
 * label (Spanish runs longer, NAV-12) never squeezes the value.
 */
export function Definitions({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <Card>
      <CardBody className="@container">
        <MetadataList className={STACK_WHEN_NARROW}>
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
  "grid-cols-[fit-content(45%)_minmax(0,1fr)] @max-md:grid-cols-1 @max-md:[&>dt]:border-b-0 @max-md:[&>dt]:pb-0.5 @max-md:[&>dt]:font-semibold @max-md:[&>dd]:pt-0 @max-md:[&>dd]:text-start @max-md:[&>dd>*]:items-start @max-md:[&>dd>*]:text-start";

export const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-secondary">{children}</span>;
