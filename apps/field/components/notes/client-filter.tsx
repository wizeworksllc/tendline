"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { NativeSelect } from "@wizeworks/silicaui-react";
import type { MyNotes } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { notesHref } from "@/lib/notes";

/** Approved: narrow the list to one individual. The address keeps the choice. */
export function ClientFilter({ clients, client }: Pick<MyNotes, "clients" | "client">) {
  const router = useRouter();
  const { t } = useWords();
  const id = useId();
  if (clients.length < 2 && !client) return null;
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="shrink-0 font-semibold">{t.notes.individual}</label>
      <NativeSelect id={id} value={client ?? ""} onChange={(e) => router.push(notesHref("approved", { client: e.target.value || null }))} className="w-full sm:w-64">
        <option value="">{t.notes.everyone}</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{clientName(c)}</option>)}
      </NativeSelect>
    </div>
  );
}
