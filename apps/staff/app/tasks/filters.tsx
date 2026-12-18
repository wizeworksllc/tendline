"use client";

import { useId } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@wizeworks/silicaui-react";
import type { TaskOptions, TaskView } from "@tendline/contracts";
import { useWords } from "@/components/lang";

/**
 * One select that narrows the list by a key in the address, so the view can be kept as a link.
 * The empty value is the default ("Everyone", or "My tasks"). Changing it goes back to the list,
 * so an open task's panel closes.
 */
function QuerySelect({ name, label, options, drop = [] }: { name: string; label: string; options: { id: string; text: string }[]; drop?: string[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">{label}</label>
      <NativeSelect
        id={id}
        value={params.get(name) ?? ""}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value) next.set(name, e.target.value);
          else next.delete(name);
          for (const key of ["page", ...drop]) next.delete(key);
          router.push(next.size ? `/tasks?${next}` : "/tasks");
        }}
        className="w-auto max-w-56 max-sm:min-w-0 max-sm:flex-1"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.text}</option>
        ))}
      </NativeSelect>
    </>
  );
}

/**
 * TASK-04: whose tasks (mine, the ones I gave, and every task for Owner and Operations),
 * then, on All tasks, one person or one client.
 */
export function TaskFilters({ views, view, options }: { views: readonly TaskView[]; view: TaskView; options: TaskOptions | null }) {
  const { t: words, terms } = useWords();
  const t = words.work.tasks;
  return (
    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
      <QuerySelect
        name="view"
        label={t.whose}
        options={views.map((v) => ({ id: v === "mine" ? "" : v, text: terms.taskView[v] }))}
        drop={["assignee", "client"]}
      />
      {view === "all" && options && (
        <>
          <QuerySelect name="assignee" label={t.personFilter} options={[{ id: "", text: t.everyone }, ...options.people.map((p) => ({ id: p.id, text: p.name }))]} />
          <QuerySelect name="client" label={t.clientFilter} options={[{ id: "", text: t.allClients }, ...options.clients.map((c) => ({ id: c.id, text: `${c.lastName}, ${c.firstName}` }))]} />
        </>
      )}
    </div>
  );
}
