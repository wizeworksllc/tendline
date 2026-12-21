import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { STAFF_LIST_QUERY } from "@tendline/contracts";
import { Download, IdCard } from "@tendline/ui/icons";
import { FilterPills } from "@/components/filter-pills";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { SettingsLinks } from "@/components/settings/settings-links";
import { StatusTabs } from "@/components/status-tabs";
import { listStaff } from "@/app/individuals/data";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listStaffPage, type StaffFilters } from "./data";
import { AddStaffDialog } from "./dialogs";
import { StaffFiltersBar } from "./filters";
import { StaffTable } from "./staff-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.staff.title };
}

/** STAFF-01, STAFF-03: everyone on the team, with the credential that needs attention first. */
export default async function StaffPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: StaffFilters = Object.fromEntries(STAFF_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const status = f.status === "inactive" ? "inactive" : "active";
  const [can, { t: words }] = await Promise.all([rights(), getWords()]);
  const t = words.visits.staff;
  const [list, people] = await Promise.all([listStaffPage({ ...f, status }), can.staff ? listStaff() : Promise.resolve([])]);
  const { items, month, counts, attention, total, page, pageSize } = list;

  const href = (changes: Partial<StaffFilters>) => {
    const next = { ...f, page: undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/staff${p.size ? `?${p}` : ""}`;
  };
  const searching = Boolean(f.q || f.role);
  // STAFF-01: the export keeps the filters shown, and holds every match, not just this page.
  const exportQuery = new URLSearchParams(Object.entries({ status: f.status, q: f.q, role: f.role, attention: f.attention }).filter(([, v]) => v) as [string, string][]);

  const summary =
    status === "active"
      ? [
          t.active(counts.active),
          attention.lapsed ? t.lapsed(attention.lapsed) : "",
          attention.expiring ? t.expiring(attention.expiring) : "",
          !attention.lapsed && !attention.expiring ? t.allCurrent : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : t.former(counts.inactive);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={summary}
        actions={
          items.length > 0 || can.staff ? (
            <>
              {/* D-104: accounts and roles live in Settings; the office gets there from here. */}
              <SettingsLinks slugs={["users"]} />
              {items.length > 0 && (
                <a href={`/staff/export${exportQuery.size ? `?${exportQuery}` : ""}`} className="btn" download>
                  <Download aria-hidden />
                  {t.exportStaff}
                </a>
              )}
              {can.staff && <AddStaffDialog people={people} />}
            </>
          ) : undefined
        }
      />

      <StatusTabs
        label={t.status}
        tabs={[
          { label: t.activeTab, href: href({ status: undefined, attention: undefined }), count: counts.active, current: status === "active" },
          { label: t.inactiveTab, href: href({ status: "inactive", attention: undefined }), count: counts.inactive, current: status === "inactive" },
        ]}
      >
        <StaffFiltersBar />
      </StatusTabs>

      {status === "active" && counts.active > 0 && (
        <FilterPills
          label={t.show}
          pills={[
            { label: t.all, href: href({ attention: undefined }), count: counts.active, current: !f.attention },
            { label: t.lapsedPill, href: href({ attention: "lapsed" }), count: attention.lapsed, current: f.attention === "lapsed", warn: true },
            { label: t.expiringPill, href: href({ attention: "expiring" }), count: attention.expiring, current: f.attention === "expiring", warn: true },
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
            title={searching || f.attention ? t.nobodyMatches : status === "active" ? t.noStaff : t.noFormer}
            description={
              searching
                ? t.checkSpelling
                : f.attention
                  ? t.groupCurrent
                  : status === "active"
                    ? t.addEach
                    : t.appearWhen
            }
            actions={
              searching || f.attention ? (
                <Link href={href({ q: undefined, role: undefined, attention: undefined })} className="btn">{t.clearFilters}</Link>
              ) : undefined
            }
          />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
