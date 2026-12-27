import Link from "next/link";
import { Badge } from "@wizeworks/silicaui-react";
import { STAFF_TABS, type StaffTab } from "@tendline/contracts";
import { ActAlerts } from "@/components/act-list";
import { PersonAvatar } from "@/components/person-avatar";
import { PageCrumbs, RecordHeader } from "@/components/record-parts";
import { RecordTabs } from "@/components/record-tabs";
import { getWords } from "@/lib/lang";
import { credentialRows, staffTodo } from "../../credentials";
import { StaffMore } from "../../dialogs";
import { staffPage, staffTab } from "../../tabs";
import { staffFrame } from "../frame";

/**
 * STAFF-01, STAFF-02 (D-131, D-161): every tab of a staff record shares this frame: the breadcrumb, the person and
 * their buttons, the credentials to see to in the pill, and the tabs. Each tab is its own URL; one the reader may not
 * open is not there. A BCBA reading their team gets no Edit.
 */
export default async function StaffLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const [{ id }, { lang, t: words, f }] = await Promise.all([params, getWords()]);
  const { person, can, people, logs, time, documents } = await staffFrame(id);
  const t = words.visits.member;
  const s = words.visits.staff;
  const counts: Record<Exclude<StaffTab, "overview">, number | null> = {
    individuals: people && people.total,
    "service-logs": logs && logs.total,
    time: time && time.items.length,
    credentials: credentialRows(person).length,
    documents: documents && documents.items.length,
  };
  return (
    <article aria-labelledby="staff-name" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: s.title, href: "/staff" }, { label: person.name }]} />

      <RecordHeader
        titleId="staff-name"
        title={person.name}
        photo={<PersonAvatar name={person.name} photoId={person.photoId} size="lg" label={false} />}
        badge={
          <>
            <Badge variant="soft" color={person.active ? "primary" : undefined}>{person.active ? t.active : t.inactive}</Badge>
            {person.leavesOn && <Badge variant="soft" color="warning">{s.lastDayOn(f.date(person.leavesOn))}</Badge>}
          </>
        }
        facts={[person.title, person.region, person.startDate && words.office.records.staff.started(f.date(person.startDate))].filter(Boolean).join(" · ")}
        actions={
          can.staff && (
            <>
              <Link href={`${staffPage(person.id)}/edit`} className="btn">{words.common.edit}</Link>
              <StaffMore person={person} />
            </>
          )
        }
      />

      <ActAlerts name={`staff-${person.id}`} lines={staffTodo(person, lang)} />
      <RecordTabs
        label={words.clients.record.tabs}
        tabs={STAFF_TABS.flatMap((tab) => {
          const count = tab === "overview" ? undefined : counts[tab];
          return count === null ? [] : [{ key: tab, label: words.office.records.tab[tab], href: staffTab(person.id, tab), ...(count === undefined ? {} : { count }) }];
        })}
      />
      {children}
    </article>
  );
}
