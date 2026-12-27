"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { AUDIT_SORT_START, type AuditLog } from "@tendline/contracts";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { auditColumns } from "./sorts";
import { actionText, what, when, who } from "./format";

/** PLAT-03: one page of the entries. A person's name keeps the filters and shows theirs alone. */
export function AuditTable({ log, filters }: { log: AuditLog; filters: Record<string, string> }) {
  const { lang, t, terms } = useWords();
  const w = t.settings.audit;
  const columns = auditColumns(t);
  const only = (staff: string) => {
    const next = new URLSearchParams({ ...filters, staff });
    next.delete("page");
    return `/settings/audit-log?${next}`;
  };
  return (
    <Card>
      <Table size="sm" stack="2xl">
        <thead>
          <tr>
            <SortHead column={columns.when} start={AUDIT_SORT_START} />
            <SortHead column={columns.who} start={AUDIT_SORT_START} />
            <SortHead column={columns.action} start={AUDIT_SORT_START} />
            <th scope="col">{w.what}</th>
            <th scope="col">{w.from}</th>
          </tr>
        </thead>
        <tbody>
          {log.items.map((e) => {
            const it = what(e, lang);
            return (
              <tr key={e.id}>
                <th scope="row" className="whitespace-nowrap font-normal tabular-nums">{when(e.at, log.today, lang)}</th>
                <td>
                  {e.actor ? (
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={e.actor.name} photoId={null} size="sm" label={false} className="flex-none" />
                      <Link href={only(e.actor.id)} className="link link-hover" title={w.onlyEntries(e.actor.name)}>{who(e, lang)}</Link>
                    </span>
                  ) : (
                    who(e, lang)
                  )}
                </td>
                <td>{e.action === "break_glass" ? <StateLabel text={terms.auditAction[e.action]} tone="error" /> : actionText(e, lang)}</td>
                <td data-label={w.what}>{it.href ? <Link href={it.href} className="link link-primary">{it.text}</Link> : it.text}</td>
                <td data-label={w.from} className="text-secondary">{terms.auditSource[e.source]}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
