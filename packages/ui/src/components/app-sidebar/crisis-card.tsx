import type { ComponentPropsWithoutRef } from "react";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import { PhoneCall } from "../../icons";
import type { CrisisLine } from "./types";

// The portal's crisis line in the sidebar footer, above the person (PORTAL-01,
// navigation.md §1): one tap away on every page, as the dock's Help is on a phone.

/** The card: "Crisis line", the number and when it answers. The whole card calls. */
export function CrisisCard({ line }: { line: CrisisLine }) {
  return (
    <Card data-crisis-card className="row-link-host">
      <CardBody className="flex-row items-start gap-3 px-3 py-2.5">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <PhoneCall className="size-4" />
        </span>
        <a href={line.href} aria-label={line.label} className="row-link flex min-w-0 flex-1 flex-col text-base-content no-underline">
          <span className="text-sm font-semibold">{line.title}</span>
          <span className="text-sm font-semibold whitespace-nowrap text-primary">{line.number}</span>
          <span className="text-xs text-secondary">{line.note}</span>
        </a>
      </CardBody>
    </Card>
  );
}

/** The icon alone in the folded rail: a 44 px call link named by the label. Tooltip props go on the link. */
export function CrisisButton({ line, className, ...rest }: { line: CrisisLine } & Omit<ComponentPropsWithoutRef<"a">, "href">) {
  return (
    <a {...rest} href={line.href} aria-label={line.label} data-crisis-button className={`grid size-11 shrink-0 place-items-center rounded-full ${className ?? ""}`}>
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
        <PhoneCall className="size-5" />
      </span>
    </a>
  );
}
