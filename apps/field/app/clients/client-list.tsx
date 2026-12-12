"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldLabel, Input, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyClientRow } from "@tendline/contracts";
import { ChevronRight, Search } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";

type Row = MyClientRow & { next: string };

/** Find a client by name. The typed words stay in the page, never in the address. */
export function ClientList({ clients }: { clients: Row[] }) {
  const { t } = useWords();
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return clients;
    return clients.filter((c) => words.every((w) => `${c.firstName} ${c.lastName}`.toLowerCase().includes(w)));
  }, [clients, q]);

  return (
    // The list reacts to its own width: one column on a phone, two on a tablet or laptop, three on a wide screen.
    <Card className="@container">
      <CardBody className="gap-3">
        <Field className="@xl:max-w-md">
          <FieldLabel className="sr-only">{t.clients.search}</FieldLabel>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-base-content/60" />
            <FieldControl
              render={<Input type="search" className="w-full pl-9" />}
              value={q}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
              placeholder={t.clients.search}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
        </Field>
        {shown.length === 0 ? (
          <EmptyState size="sm" title={t.clients.noMatch} />
        ) : (
          <List className="-mx-1 grid grid-cols-1 @xl:grid-cols-2 @xl:gap-x-6 @6xl:grid-cols-3 @xl:[&>*:nth-child(2)]:border-t-0 @6xl:[&>*:nth-child(3)]:border-t-0" aria-label={t.clients.title}>
            {shown.map((c) => (
              <ListRow key={c.id} className="relative min-h-16 items-center gap-3 px-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/clients/${c.id}`} className="font-semibold after:absolute after:inset-0">
                    {clientName(c)}
                  </Link>
                  {(c.facility ?? c.city) && <span className="text-sm text-base-content/70">{c.facility ?? c.city}</span>}
                  <span className="text-sm text-base-content/70">{c.next}</span>
                </span>
                {c.plan && <Badge variant="soft" color="primary" className="shrink-0">{t.clients.plan}</Badge>}
                <ChevronRight aria-hidden className="size-4 shrink-0 text-base-content/50" />
              </ListRow>
            ))}
          </List>
        )}
      </CardBody>
    </Card>
  );
}
