import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, ShieldAlert } from "@tendline/ui/icons";
import { myClient } from "@/app/individuals/data";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getIncidents } from "./data";
import { clientText, kindName } from "./kind";

export async function generateMetadata() {
  return { title: (await getWords()).t.incidents.title };
}

/** QA-01, QA-02: the consultant's incidents, newest first, and Report incident. Each row opens one (D-64). `client`: only those about one individual, from their page (VISIT-23). */
export default async function IncidentsPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const asked = (await searchParams).client;
  const about = asked ? await myClient(asked) : null;
  const [list, today, { lang, t, terms, f }] = await Promise.all([getIncidents(about?.client.id), readerToday(), getWords()]);
  const w = t.incidents;
  return (
    <>
      <AppBar title={w.title} {...(about ? { start: <BackLink href={`/individuals/${about.client.id}`} label={w.backToPerson} /> } : {})} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm text-secondary md:text-base">{about ? w.aboutOne(clientName(about.client)) : w.lede}</p>
          <Link href={about ? `/incidents/new?client=${about.client.id}` : "/incidents/new"} className="btn btn-primary max-sm:w-full">{w.report}</Link>
        </div>
        {list.items.length ? (
          <Card className="overflow-hidden">
            <CardBody className="p-0">
              <List aria-label={w.title}>
                {list.items.map((x) => (
                  <ListRow key={x.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <Link href={`/incidents/${x.id}`} className="row-link font-semibold text-base-content no-underline">
                        {`${kindName(x.kind, lang, terms)} · ${f.dayTime(x.occurredAt, today)}`}
                      </Link>
                      <span className="text-sm text-secondary">{[clientText(x, w), w.reportedBy(x.reportedBy.name)].filter(Boolean).join(" · ")}</span>
                    </span>
                    {x.reviewed ? <StateLabel text={w.reviewed} tone="ok" /> : <StateLabel text={w.waiting} tone="muted" />}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ShieldAlert aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
