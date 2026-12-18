import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { TasksScreen } from "../screen";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.work.tasks.title };
}

/** TASK-04: one task open beside the list. A notice about a task links here; the title is never in the address. */
export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  return <TasksScreen raw={raw} chosenId={id} />;
}
