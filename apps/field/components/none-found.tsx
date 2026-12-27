import type { ReactNode } from "react";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Search } from "@tendline/ui/icons";

/** D-159: in place of a list's rows: there are none, or the words typed and the filters leave none. */
export function NoneFound({ title, text, icon }: { title: string; text: string; icon?: ReactNode }) {
  return (
    <Card>
      <CardBody>
        <EmptyState icon={icon ?? <Search aria-hidden />} title={title} description={text} />
      </CardBody>
    </Card>
  );
}
