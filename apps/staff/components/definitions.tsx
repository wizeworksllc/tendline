import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";

/** A term and value list on a card, for record details. */
export function Definitions({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <Card>
      <CardBody>
        <MetadataList>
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

export const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-secondary">{children}</span>;
