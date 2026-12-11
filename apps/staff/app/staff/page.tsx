import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { STAFF_LIST_QUERY } from "@tendline/contracts";
import { IdCard } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusTabs } from "@/components/status-tabs";
import { listStaff } from "@/app/clients/data";
import { rights } from "@/lib/rights";
import { listStaffPage, type StaffFilters } from "./data";
import { AddStaffDialog } from "./dialogs";
import { StaffFiltersBar } from "./filters";
import { StaffTable } from "./staff-table";

export const metadata: Metadata = { title: "Staff" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** STAFF-01, STAFF-03: everyone on the team, with the credential that needs attention first. */
export default async function StaffPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: StaffFilters = Object.fromEntries(STAFF_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const status = f.status === "inactive" ? "inactive" : "active";
  const can = await rights();
  const [list, people] = await Promise.all([listStaffPage({ ...f, status }), can.staff ? listStaff() : Promise.resolve([])]);
  const { items, month, counts, attention, total, page, pageSize } = list;

  const href = (changes: Partial<StaffFilters>) => {
    const next = { ...f, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/staff${p.size ? `?${p}` : ""}`;
  };
  const searching = Boolean(f.q || f.role);

  const summary =
    status === "active"
      ? [
          `${plural(counts.active, "active staff member", "active staff")}.`,
          attention.lapsed ? `${plural(attention.lapsed, "person has", "people have")} a lapsed or missing credential and should not see clients until it is on file.` : "",
          attention.expiring ? `${plural(attention.expiring, "person has", "people have")} a credential expiring within 30 days.` : "",
          !attention.lapsed && !attention.expiring ? "Every required credential is current." : "",
        ]
          .filter(Boolean)
          .join(" ")
      : `${plural(counts.inactive, "former staff member", "former staff")}. Their records, notes and credentials are kept.`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Staff" description={summary} actions={can.staff ? <AddStaffDialog people={people} /> : undefined} />

      <StatusTabs
        label="Staff status"
        tabs={[
          { label: "Active", href: href({ status: undefined, attention: undefined }), count: counts.active, current: status === "active" },
          { label: "Inactive", href: href({ status: "inactive", attention: undefined }), count: counts.inactive, current: status === "inactive" },
        ]}
      >
        <StaffFiltersBar />
      </StatusTabs>

      {status === "active" && counts.active > 0 && (
        <FilterPills
          label="Show"
          pills={[
            { label: "All", href: href({ attention: undefined }), count: counts.active, current: !f.attention },
            { label: "Lapsed or missing", href: href({ attention: "lapsed" }), count: attention.lapsed, current: f.attention === "lapsed", warn: true },
            { label: "Expiring in 30 days", href: href({ attention: "expiring" }), count: attention.expiring, current: f.attention === "expiring", warn: true },
          ]}
        />
      )}

      {items.length ? (
        <>
          <StaffTable people={items} month={month} />
          <Pager page={page} pageSize={pageSize} total={total} />
        </>
      ) : (
        <Card>
          <CardBody>
          <EmptyState
            icon={<IdCard aria-hidden />}
            title={searching || f.attention ? "Nobody matches" : status === "active" ? "No staff yet" : "No former staff"}
            description={
              searching
                ? "Check the spelling, or clear the filters."
                : f.attention
                  ? "Every credential in this group is current."
                  : status === "active"
                    ? "Add each person who works with clients or runs the office."
                    : "People appear here when they are deactivated."
            }
            actions={
              searching || f.attention ? (
                <Link href={href({ q: undefined, role: undefined, attention: undefined })} className="btn">Clear filters</Link>
              ) : undefined
            }
          />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
