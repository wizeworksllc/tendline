import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getTask, taskOptions } from "../../data";
import { listQuery } from "../../list-query";
import { TaskForm } from "../../task-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.work.tasks.editTitle };
}

/**
 * TASK-01 (D-131, form pages): change an open task. A crisis call follow-up has three fields, so it keeps
 * its dialog beside the list and has no page.
 */
export default async function ChangeTaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const list = listQuery(raw);
  const [task, options, user, words] = await Promise.all([getTask(id), taskOptions(), currentUser(), getWords()]);
  if (!task || task.done || !task.can.edit || task.fromCrisisCall) notFound();
  const w = words.t.work.tasks;
  const q = list ? `?${list}` : "";
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: `/tasks${q}` }, { label: task.title, href: `/tasks/${task.id}${q}` }, { label: w.editTitle }]} />
      <PageHeader title={w.editTitle} description={w.editText} />
      <TaskForm task={task} options={options} me={user?.id ?? null} list={list} />
    </div>
  );
}
