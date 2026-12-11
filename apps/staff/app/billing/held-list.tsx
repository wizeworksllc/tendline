import Link from "next/link";
import { List, ListRow } from "@wizeworks/silicaui-react";
import type { HeldLine } from "@tendline/contracts";
import { CircleAlert } from "@tendline/ui/icons";
import { heldDetail } from "@/lib/billing";

/** BILL-03: held visits, each with its reason and the link that fixes it. */
export function HeldList({ items, names = "initials", showCenter = false }: { items: HeldLine[]; names?: "initials" | "full"; showCenter?: boolean }) {
  return (
    <List>
      {items.map((h) => {
        const d = heldDetail(h, names);
        return (
          <ListRow key={`${h.visitId}-${h.reason}`} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-2.5">
            <span className="flex min-w-0 flex-1 basis-64 items-start gap-2">
              <CircleAlert aria-hidden className="mt-0.5 size-4 flex-none text-error" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">
                  {d.title}
                  {showCenter && <span className="font-normal text-secondary"> · {h.center.shortName ?? h.center.name}</span>}
                </span>
                <span className="text-sm text-secondary">{d.text}</span>
              </span>
            </span>
            <Link href={d.href} className="link link-primary pl-6 text-sm font-semibold whitespace-nowrap sm:pl-0">
              {d.action}
            </Link>
          </ListRow>
        );
      })}
    </List>
  );
}
