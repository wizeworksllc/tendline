"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertContent, AlertTitle, Badge, Card, EmptyState, Heading, List, ListColGrow, ListRow, SearchInput } from "@wizeworks/silicaui-react";
import { Building2, ChevronRight, Clock, SearchX, ShieldCheck, Stethoscope, Users, type LucideIcon } from "@tendline/ui/icons";
import { matches } from "@/components/settings/find";
import { useWords } from "@/components/lang";
import type { SettingsHome } from "./overview";

/** Each group's icon, beside its name. */
const ICONS: Record<string, LucideIcon> = { agency: Building2, people: Users, pay: Clock, clinical: Stethoscope, data: ShieldCheck };

/**
 * D-104: the Settings home on the screen. The box narrows the groups to the
 * pages whose words hold every word typed; the words stay in the browser.
 * Groups sit in two columns from a wide page, one below it.
 */
export function SettingsHomeView({ home, title, lede }: { home: SettingsHome; title: string; lede: string }) {
  const { t } = useWords();
  const w = t.shared.settingsNav;
  const [q, setQ] = useState("");
  const typed = q.trim();
  const groups = home.groups
    .map((g) => ({ ...g, all: g.rows.length, rows: g.rows.filter((r) => matches(typed, [r.label, r.now, r.words])) }))
    .filter((g) => g.rows.length > 0);
  const found = groups.reduce((n, g) => n + g.rows.length, 0);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-1.5">
          <h1>{title}</h1>
          <p className="text-secondary">{lede}</p>
        </div>
        <SearchInput aria-label={w.home.find} placeholder={w.home.find} value={q} onValueChange={setQ} className="w-full sm:w-72" />
      </header>

      {!typed && home.attention.length > 0 && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{w.attention.title}</AlertTitle>
            <ul className="flex flex-col gap-1">
              {home.attention.map((x) => (
                <li key={x.slug} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className="font-semibold">{x.label}</span>
                  <span className="min-w-0 flex-1 basis-64">{x.text}</span>
                  <Link href={`/settings/${x.slug}`} className="link font-semibold">{x.act}</Link>
                </li>
              ))}
            </ul>
          </AlertContent>
        </Alert>
      )}

      {typed && found > 0 && <p role="status" className="text-secondary">{w.home.found(found, typed)}</p>}
      {typed && found === 0 && (
        <div role="status">
          <EmptyState icon={<SearchX aria-hidden />} title={w.home.none(typed)} description={w.home.noneText} />
        </div>
      )}

      <div className="@container">
        <div className="gap-5 @4xl:columns-2">
          {groups.map((g) => {
            const Icon = ICONS[g.id] ?? Building2;
            return (
              <section key={g.id} aria-labelledby={`group-${g.id}`} className="mb-5 break-inside-avoid">
                <Card>
                  <div className="flex items-center gap-2.5 px-4 pt-3.5 pb-2.5">
                    <Icon aria-hidden className="size-5 shrink-0 text-primary" />
                    <Heading level={2} size={6} id={`group-${g.id}`} className="flex-1">{g.name}</Heading>
                    {typed && <span className="text-sm text-secondary">{w.home.groupCount(g.rows.length, g.all)}</span>}
                  </div>
                  <List hover>
                    {g.rows.map((r) => (
                      <ListRow key={r.slug} className="row-link-host items-center">
                        <ListColGrow className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Link href={`/settings/${r.slug}`} className="row-link font-semibold text-base-content no-underline">{r.label}</Link>
                            {r.badge && <Badge color="warning" variant="soft" size="sm">{r.badge}</Badge>}
                          </span>
                          <span className="text-sm text-secondary">{r.now}</span>
                        </ListColGrow>
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                      </ListRow>
                    ))}
                  </List>
                </Card>
              </section>
            );
          })}
        </div>
      </div>

      <p className="text-sm text-secondary">{w.home.roles}</p>
    </>
  );
}
