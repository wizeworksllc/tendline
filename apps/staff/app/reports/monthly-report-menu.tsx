"use client";

import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { ChevronDown, Download } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

/** DASH-05: pick a month, get its report as a PDF. The newest month is to date. */
export function MonthlyReportMenu({ months }: { months: { value: string; label: string }[] }) {
  const w = useWords().t.office.reports;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button>
          <Download aria-hidden />
          {w.monthly}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {months.map((m) => (
          <DropdownMenuItem key={m.value} onClick={() => window.location.assign(`/reports/monthly/${m.value}`)}>
            {w.pdf(m.label)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
