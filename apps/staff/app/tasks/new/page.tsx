import type { Metadata } from "next";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { taskOptions } from "../data";
import { listQuery } from "../list-query";
import { TaskForm } from "../task-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.work.tasks.addTitle };
}

/** TASK-01 (D-131, form pages): add a task. The list's filters ride along in the address, so Cancel and Add go back to it. */
export default async function AddTaskPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const list = listQuery(await searchParams);
  const [options, user, { t }] = await Promise.all([taskOptions(), currentUser(), getWords()]);
  const w = t.work.tasks;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: `/tasks${list ? `?${list}` : ""}` }, { label: w.addTitle }]} />
      <PageHeader title={w.addTitle} description={w.addText} />
      <TaskForm options={options} me={user?.id ?? null} list={list} />
    </div>
  );
}
