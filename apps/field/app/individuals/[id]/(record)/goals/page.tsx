import { Target } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { person, personGoals } from "@/app/individuals/data";
import { GoalsTable } from "@/components/individual/goals-table";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { NoRows, ONE_PAGE, type Asked } from "@/components/record-lists/record-lists";
import { GOAL_START, goalColumns, goalRows } from "@/lib/individual";
import { getWords } from "@/lib/lang";

/** GOAL-04, D-161: every goal worked on now or met, with how it is going. Each opens its own page, with the chart. */
export default async function GoalsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const [, goals, words] = await Promise.all([person(id), personGoals(id), getWords()]);
  const w = words.t.clients.goals;
  const rows = goalRows(goals.items, asked.sort);
  if (!rows.length) return <NoRows icon={<Target aria-hidden />} title={w.none} text={w.noneText} />;
  return (
    <ListSearch>
      <IndexList toolbar={rows.length > ONE_PAGE ? <IndexFilters filters={[]} find="findLog" sorts={{ columns: Object.values(goalColumns(words)), start: GOAL_START }} /> : undefined}>
        <ListRows rows={rows.map((g) => ({ id: g.id, text: `${g.name} ${g.measure}` }))} empty={<NoRows title={w.noMatch} />}>
          <GoalsTable id={id} goals={rows} words={words} />
        </ListRows>
      </IndexList>
    </ListSearch>
  );
}
