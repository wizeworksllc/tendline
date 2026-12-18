import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { TasksScreen } from "./screen";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.work.tasks.title };
}

/** TASK-04: the reader's tasks, the ones they gave, and every task for Owner and Operations. */
export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <TasksScreen raw={await searchParams} />;
}
