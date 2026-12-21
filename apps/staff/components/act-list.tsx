"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, AlertContent, AlertTitle, Button } from "@wizeworks/silicaui-react";
import { useWords } from "@/components/lang";

export interface ActLine {
  key: string;
  label: string;
  text: string;
  act: string;
  href: string;
}

/** How many lines show before "Show all". */
const SHOWN = 3;

/**
 * DASH-01 (D-106), BILL-05 (D-107): the things to act on at the top of a home
 * page, each with its one link: Needs a look on Reports, To do on Billing.
 * Nothing to act on, no box.
 */
export function ActList({ title, lines }: { title: string; lines: ActLine[] }) {
  const { t } = useWords();
  const w = t.shared.actList;
  const [all, setAll] = useState(false);
  if (!lines.length) return null;
  const shown = all ? lines : lines.slice(0, SHOWN);
  return (
    <Alert color="warning" variant="soft">
      <AlertContent>
        <AlertTitle>{title}</AlertTitle>
        <ul className="flex flex-col gap-1">
          {shown.map((x) => (
            <li key={x.key} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="font-semibold">{x.label}</span>
              <span className="min-w-0 flex-1 basis-64">{x.text}</span>
              <Link href={x.href} className="link font-semibold">{x.act}</Link>
            </li>
          ))}
        </ul>
        {lines.length > SHOWN && (
          <Button size="sm" variant="link" className="self-start px-0" aria-expanded={all} onClick={() => setAll((on) => !on)}>
            {all ? w.less : w.more}
          </Button>
        )}
      </AlertContent>
    </Alert>
  );
}
