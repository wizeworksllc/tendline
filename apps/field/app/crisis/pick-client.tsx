"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldDescription, FieldLabel, Input, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, Search } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import type { PickableClient } from "./data";

/** Find the client by first name, last name or UCI. Opening one starts the call log with their plan. */
export function PickClient({ clients, call }: { clients: PickableClient[]; /** CRISIS-06: the phone call being logged. */ call?: string }) {
  const { t } = useWords();
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return clients;
    return clients.filter((c) => {
      const hay = `${c.firstName} ${c.lastName} ${c.uci ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [clients, q]);

  return (
    // The list reacts to its own width: one column on a phone, two from a tablet on.
    <Card className="@container">
      <CardBody className="gap-3">
        <Field className="@3xl:max-w-xl">
          <FieldLabel className="font-semibold">{t.crisis.whoAbout}</FieldLabel>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-base-content/60" />
            <FieldControl
              render={<Input type="search" className="w-full pl-9" />}
              value={q}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
              placeholder={t.crisis.searchHint}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
          <FieldDescription>{t.crisis.pickText}</FieldDescription>
        </Field>

        {clients.length === 0 ? (
          <EmptyState size="sm" title={t.crisis.noClients} description={t.crisis.noClientsText} />
        ) : shown.length === 0 ? (
          <EmptyState size="sm" title={t.crisis.noMatch} description={t.crisis.noMatchText} />
        ) : (
          <List className="-mx-1 grid grid-cols-1 @xl:grid-cols-2 @xl:gap-x-6 @6xl:grid-cols-3 @xl:[&>*:nth-child(2)]:border-t-0 @6xl:[&>*:nth-child(3)]:border-t-0" aria-label={t.crisis.clients}>
            {shown.map((c) => (
              <ListRow key={c.id} className="relative min-h-16 items-center gap-3 px-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/crisis/new?client=${c.id}${call ? `&call=${call}` : ""}`} className="font-semibold after:absolute after:inset-0">
                    {clientName(c)}
                  </Link>
                  {c.uci && <span className="text-sm text-base-content/70">{t.crisis.uci(c.uci)}</span>}
                </span>
                {!c.plan && <Badge variant="soft" color="warning" className="shrink-0">{t.crisis.noPlan}</Badge>}
                <ChevronRight aria-hidden className="size-4 shrink-0 text-base-content/50" />
              </ListRow>
            ))}
          </List>
        )}
      </CardBody>
    </Card>
  );
}
