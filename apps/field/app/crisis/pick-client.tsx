"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldDescription, FieldLabel, Heading, Input, List, ListRow } from "@wizeworks/silicaui-react";
import type { CrisisClientRow } from "@tendline/contracts";
import { ChevronRight, Search } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { fullName } from "@/lib/format";

/**
 * CRISIS-02: who the call is about. The reader's own individuals first, then
 * the rest of the crisis line, each with where they are, so the right person is
 * picked the first time. Opening one starts the call, or moves a running one.
 */
export function PickClient({ clients, call }: { clients: CrisisClientRow[]; /** CRISIS-06: the phone call being logged. */ call?: string }) {
  const w = useWords().t.crisis;
  const [q, setQ] = useState("");
  const base = useId();
  const groups = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = clients.filter((c) => {
      const hay = `${c.firstName} ${c.lastName} ${c.uci ?? ""}`.toLowerCase();
      return words.every((x) => hay.includes(x));
    });
    return [
      { key: "mine", title: w.yours, rows: shown.filter((c) => c.mine) },
      { key: "rest", title: w.others, rows: shown.filter((c) => !c.mine) },
    ].filter((g) => g.rows.length);
  }, [clients, q, w]);

  return (
    <Card>
      <CardBody className="gap-3">
        <Field>
          <FieldLabel className="text-lg leading-snug font-semibold lg:text-2xl">
            <h2 className="font-[inherit] text-[length:inherit] leading-[inherit]">{w.whoAbout}</h2>
          </FieldLabel>
          <div className="relative mt-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-secondary" />
            <FieldControl
              render={<Input type="search" size="lg" className="w-full pl-11 text-base" />}
              value={q}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
              placeholder={w.searchHint}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
          <FieldDescription>{w.pickHint}</FieldDescription>
        </Field>
        {clients.length === 0 ? (
          <EmptyState size="sm" title={w.noClients} description={w.noClientsText} />
        ) : groups.length === 0 ? (
          <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
        ) : (
          groups.map((g) => (
            <section key={g.key} aria-labelledby={`${base}-${g.key}`} className="flex flex-col gap-1">
              <Heading level={3} size={6} id={`${base}-${g.key}`}>{g.title}</Heading>
              <List className="-mx-2">
                {g.rows.map((c) => (
                  <ListRow key={c.id} className="row-link-host min-h-15 items-center gap-3 px-2 py-2">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/crisis/new?client=${c.id}${call ? `&call=${call}` : ""}`} className="row-link font-semibold">{fullName(c)}</Link>
                        {!c.plan && <Badge variant="soft" color="warning" className="shrink-0">{w.noPlan}</Badge>}
                      </span>
                      <span className="text-sm text-secondary">{`${c.facility ?? w.atHome(c.city)}. ${c.uci ? w.uci(c.uci) : w.noUci}`}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </ListRow>
                ))}
              </List>
            </section>
          ))
        )}
      </CardBody>
    </Card>
  );
}
