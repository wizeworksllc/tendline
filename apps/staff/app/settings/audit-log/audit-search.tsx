"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { Combobox, ComboboxItem } from "@wizeworks/silicaui-react";
import { AUDIT_VIEWS } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { auditClients } from "./actions";

interface Option {
  /** The address parameter the choice sets, and its value: an ID or a code, never a name. */
  param: "client" | "staff" | "view";
  value: string;
  label: string;
  kind: string;
}

/**
 * PLAT-03: one box to find a client, a person or an action.
 * Each choice is a filter the API applies; the address gets the ID or code,
 * so a client's name never reaches a URL or a log.
 */
export function AuditSearch({ people }: { people: { id: string; name: string }[] }) {
  const { t, terms } = useWords();
  const w = t.settings.audit;
  const router = useRouter();
  const { path, params } = usePageAddress();
  const labelId = useId();
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    let live = true;
    auditClients().then((list) => live && setClients(list));
    return () => {
      live = false;
    };
  }, []);

  const items = useMemo<Option[]>(
    () => [
      ...clients.map((c) => ({ param: "client" as const, value: c.id, label: c.name, kind: w.search.client })),
      ...people.map((p) => ({ param: "staff" as const, value: p.id, label: p.name, kind: w.search.person })),
      ...AUDIT_VIEWS.filter((v) => v !== "all").map((v) => ({ param: "view" as const, value: v, label: terms.auditView[v], kind: w.search.action })),
    ],
    [clients, people, terms, w.search],
  );

  const choose = (o: Option | null) => {
    if (!o) return;
    const next = new URLSearchParams(params);
    next.set(o.param, o.value);
    next.delete("page");
    router.push(`${path}?${next}`, { scroll: false });
  };

  return (
    <div className="w-full sm:w-72">
      <span id={labelId} className="sr-only">{w.search.label}</span>
      {/* A new box after each choice, so the words typed do not stay. */}
      <Combobox
        key={params.toString()}
        items={items}
        value={null}
        onValueChange={(o) => choose(o as Option | null)}
        itemToStringLabel={(o) => (o as Option).label}
        filter={(o, query) => {
          const x = o as Option;
          const q = query.trim().toLocaleLowerCase();
          return !q || `${x.label} ${x.kind}`.toLocaleLowerCase().includes(q);
        }}
        renderItem={(o) => {
          const x = o as Option;
          return (
            <ComboboxItem key={`${x.param}-${x.value}`} value={o} indicator={false}>
              <span className="flex w-full items-baseline justify-between gap-3">
                <span>{x.label}</span>
                <span className="text-sm text-secondary">{x.kind}</span>
              </span>
            </ComboboxItem>
          );
        }}
        placeholder={w.search.label}
        emptyMessage={w.search.noMatch}
        clearable={false}
        aria-labelledby={labelId}
      />
    </div>
  );
}
