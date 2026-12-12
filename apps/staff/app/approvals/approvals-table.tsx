"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, use, useId, useState } from "react";
import { Card, EmptyState, Input, NativeSelect, Table } from "@wizeworks/silicaui-react";
import type { ApprovalItem, ApprovalView } from "@tendline/contracts";
import { AlertTriangle, Search } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName } from "@/lib/clients";
import { flagReason } from "@/lib/visits";
import { useWords } from "@/components/lang";

// The search box sits beside the tabs and the table sits below, so they share the words typed.
// The words stay in the browser: a client's name never goes into the address or a log.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function ApprovalSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

export function ApprovalFilters({ staff }: { staff: { id: string; name: string }[] }) {
  const { t: words } = useWords();
  const t = words.visits.approvals;
  const [q, setQ] = use(SearchContext);
  const router = useRouter();
  const params = useSearchParams();
  const searchId = useId();
  const staffId = useId();
  return (
    <>
      <label htmlFor={searchId} className="sr-only">{t.search}</label>
      <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
        <Input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className="w-full pl-9" />
      </div>
      <label htmlFor={staffId} className="sr-only">{t.consultant}</label>
      <NativeSelect
        id={staffId}
        value={params.get("staff") ?? ""}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          next.delete("visit");
          if (e.target.value) next.set("staff", e.target.value);
          else next.delete("staff");
          router.replace(next.size ? `/approvals?${next}` : "/approvals", { scroll: false });
        }}
        className="w-full sm:w-auto"
      >
        <option value="">{t.allConsultants}</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </NativeSelect>
    </>
  );
}

function matches(v: ApprovalItem, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [fullName(v.client), clientInitials(v.client), v.client.uci ?? "", v.staff.name].some((x) => x.toLowerCase().includes(s));
}

/** APPR-02: the queue, oldest first. Choosing a row opens it in the panel beside the list. */
export function ApprovalsTable({ items, view, selected, query }: { items: ApprovalItem[]; view: ApprovalView; selected: string | null; query: string }) {
  const { t: words, terms, f } = useWords();
  const t = words.visits.approvals;
  const [q] = use(SearchContext);
  const shown = items.filter((v) => matches(v, q));
  const href = (id: string) => `/approvals?${new URLSearchParams([...new URLSearchParams(query), ["visit", id]])}`;

  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={t.noMatch} description={t.noMatchText} />
      </Card>
    );
  }
  return (
    <Card>
      <Table hover stack="lg">
        <thead>
          <tr>
            <th scope="col">{t.client}</th>
            <th scope="col" className="hidden @2xl:table-cell">{t.consultant}</th>
            <th scope="col">{t.visit}</th>
            <th scope="col" className="hidden @3xl:table-cell">{t.service}</th>
            <th scope="col">{terms.approvalReasonHeading[view]}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((v) => {
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const current = v.id === selected;
            return (
              <tr key={v.id} aria-current={current ? "true" : undefined}>
                <th scope="row">
                  <Link href={href(v.id)} scroll={false} className="link link-hover font-semibold" aria-label={t.row(clientInitials(v.client), f.shortDay(v.scheduledStart.day), v.staff.name)}>
                    {clientInitials(v.client)}
                  </Link>
                  {/* Stacked on a phone, the consultant shares the line with the initials and the day with the time, so a row is three short lines. */}
                  <span className="font-normal text-secondary @2xl:hidden @max-lg:ms-2 @lg:block">{v.staff.name}</span>
                </th>
                <td className="hidden @2xl:table-cell">{v.staff.name}</td>
                <td className="whitespace-nowrap tabular-nums">
                  <div className="flex flex-col gap-0.5 @max-lg:flex-row @max-lg:items-baseline @max-lg:gap-2">
                    <span>{f.label(f.shortDay(v.scheduledStart.day))}</span>
                    <span className="text-sm text-secondary">{f.clockRange(from.time, to.time)}</span>
                  </div>
                </td>
                <td className="hidden @3xl:table-cell">
                  <div className="flex flex-col gap-0.5">
                    <span>{v.service.name}</span>
                    {v.minutes !== null && <span className="text-sm text-secondary">{f.duration(v.minutes)}</span>}
                  </div>
                </td>
                <td>
                  <Reason v={v} view={view} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

function Reason({ v, view }: { v: ApprovalItem; view: ApprovalView }) {
  const { lang, t: words, terms } = useWords();
  const t = words.visits.approvals;
  if (view === "auto") return <StateLabel text={t.passed} tone="ok" />;
  if (view === "sent_back") return <span>{v.last?.comment ?? terms.approvalDecision.sent_back}</span>;
  const [first, ...rest] = v.flags;
  if (!first) {
    return v.last?.decision === "reopened" ? <span>{terms.approvalDecision.reopened}: {v.last.comment}</span> : <span className="text-secondary">{t.passed}</span>;
  }
  return (
    <span className="flex items-start gap-2">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 flex-none text-warning" />
      <span>
        {flagReason(first, lang)}
        {rest.length > 0 && <span className="text-secondary">{t.andMore(rest.length)}</span>}
      </span>
    </span>
  );
}
