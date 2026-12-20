import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, Heading } from "@wizeworks/silicaui-react";

/** A card's title, with a count, a state or the way to the whole list at its right. */
export function CardHead({ title, href, link, count, children }: { title: string; href?: string; link?: string; count?: number; children?: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-3">
      <Heading level={2} size={6}>{title}</Heading>
      {count !== undefined && <Badge color="warning" variant="soft">{count}</Badge>}
      {children}
      {href && (
        <Link href={href} className="link link-hover -my-2 inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary">
          {link}
        </Link>
      )}
    </div>
  );
}
