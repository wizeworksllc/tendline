import { listSize, NOTE_WRITERS, pageRows, roleCan } from "@tendline/contracts";
import { CalendarDays } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { person, personVisits } from "@/app/individuals/data";
import { BookVisits, VisitsTable } from "@/components/individual/coming-visits";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { NoRows, ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { RecordSection } from "@/components/record-parts";
import { COMING_START, comingColumns, comingRows } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";

/** VISIT-20, D-161: every visit of the team still to come with one individual. Overview's "See all" opens it; it has no tab. */
export default async function ComingVisitsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const [, { coming }, me, words] = await Promise.all([person(id), personVisits(id), signedIn(), getWords()]);
  const w = words.t.clients.visits;
  const mine = coming.filter((v) => v.mine);
  const rows = pageRows(comingRows(asked.who === "mine" ? mine : coming, asked.sort, words), asked.page, listSize(asked.size));
  const count = { everyone: coming.length, mine: mine.length };
  return (
    <RecordSection id="coming-visits" title={w.coming} action={roleCan(me.roles, "schedule", "write") && <BookVisits id={id} words={words} />} card={false}>
      <IndexList
        toolbar={
          coming.length > ONE_PAGE ? (
            <IndexFilters
              sorts={{ columns: Object.values(comingColumns(words)), start: COMING_START }}
              filters={[{ key: "who", label: w.who, icon: "staff", start: "everyone", options: NOTE_WRITERS.map((x) => ({ value: x, label: words.t.clients.notes.who[x], count: count[x] })) }]}
            />
          ) : undefined
        }
      >
        {rows.items.length ? (
          <>
            <VisitsTable rows={rows.items} words={words} />
            <ListFoot page={rows.page} total={rows.total} />
          </>
        ) : (
          <NoRows icon={<CalendarDays aria-hidden />} title={coming.length ? w.noMatch : w.noComing} />
        )}
      </IndexList>
    </RecordSection>
  );
}
