import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { tilesFromEnv } from "@tendline/adapter-map";
import type { VisitSummary } from "@tendline/contracts";
import { Building2, ChevronRight, House, PhoneCall } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { PlanSteps } from "@/components/plan-steps";
import { NotesCard } from "@/components/team-notes";
import { StateLabel, statusTone } from "@/components/state-label";
import { PlaceMap } from "@/components/place-map";
import { getWords } from "@/lib/lang";
import { teamNotes } from "@/lib/team-notes";
import { myClient } from "../data";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.clients.title };
}

/**
 * VISIT-15: one of the consultant's clients. Where they live, who to call, the
 * plan steps, units left and the visits with this consultant. The address has
 * no map link: a map address would carry it to another company. The small map
 * is drawn in the app (PLAT-10): its tile requests carry only the area shown.
 */
export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, words] = await Promise.all([myClient(id), getWords()]);
  if (!k) notFound();
  const { t, f, terms } = words;
  const notes = await teamNotes(`/me/clients/${k.client.id}/notes`);
  const c = k.client;

  const visitList = (items: VisitSummary[], empty: string, label: string) =>
    items.length === 0 ? (
      <p className="text-sm text-secondary">{empty}</p>
    ) : (
      <List className="-mx-1" aria-label={label}>
        {items.map((v) => (
          <ListRow key={v.id} className="relative min-h-14 items-center gap-3 px-1 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col">
              <Link href={`/visits/${v.id}`} className="font-semibold row-link">
                {f.label(f.dayTime(v.scheduledStart, k.today))}
              </Link>
              <span className="text-sm text-secondary">{v.service.name}</span>
            </span>
            {v.late ? <StateLabel text={t.clients.late} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />}
            <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
          </ListRow>
        ))}
      </List>
    );

  return (
    <>
      <AppBar start={<BackLink href="/individuals" label={t.clients.back} />} title={`${c.firstName} ${c.lastName}`} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 lg:pb-12 md:gap-5`}>
        <p className="text-sm text-secondary">
          {[c.uci && t.clients.uci(c.uci), t.clients.speaks(terms.language[c.language])].filter(Boolean).join(" · ")}
        </p>

        {/* A phone reads one column. On a tablet the address, contacts and units sit two across above the plan;
            from 1024 px they are a side panel. */}
        <div className="flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:items-start md:gap-5 lg:order-2 lg:grid-cols-1">
            <Card>
              <CardBody className="gap-3">
                <div className="flex items-start gap-3">
                  {c.facility ? <Building2 aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /> : <House aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />}
                  <div className="flex min-w-0 flex-col">
                    <Heading level={2} size={6}>{t.clients.address}</Heading>
                    {c.facility && <span>{t.clients.facility(c.facility)}</span>}
                    {c.addressLine ? (
                      <span>
                        {c.addressLine}
                        <br />
                        {[c.city, c.zip].filter(Boolean).join(" ")}
                      </span>
                    ) : (
                      <span className="text-sm text-secondary">{t.clients.noAddress}</span>
                    )}
                  </div>
                </div>
                {c.addressLine && <PlaceMap tiles={tilesFromEnv(process.env)} point={c.point} label={t.clients.addressMap} />}
              </CardBody>
            </Card>

            <Card>
              <CardBody className="gap-1">
                <Heading level={2} size={6}>{t.clients.contacts}</Heading>
                {k.contacts.length === 0 ? (
                  <EmptyState size="sm" title={t.clients.noContacts} description={t.clients.noContactsText} />
                ) : (
                  <List className="-mx-1" aria-label={t.clients.contacts}>
                    {k.contacts.map((p) => (
                      <ListRow key={p.id} className="min-h-14 items-center gap-3 px-1 py-2.5">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-semibold">{p.name}</span>
                          <span className="text-sm text-secondary">
                            {[p.detail || terms.contactRelationship[p.relationship], terms.language[p.language]].join(" · ")}
                          </span>
                        </span>
                        {p.phone && (
                          <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} aria-label={t.clients.call(p.name)} className="btn btn-ghost btn-square shrink-0">
                            <PhoneCall aria-hidden />
                          </a>
                        )}
                      </ListRow>
                    ))}
                  </List>
                )}
              </CardBody>
            </Card>

            <Card className="md:col-span-2 lg:col-span-1">
              <CardBody className="gap-1">
                <Heading level={2} size={6}>{t.clients.units}</Heading>
                {k.units.length === 0 ? (
                  <p className="text-sm text-secondary">{t.clients.noUnits}</p>
                ) : (
                  <List className="-mx-1" aria-label={t.clients.units}>
                    {k.units.map((u, i) => (
                      <ListRow key={i} className="flex-col items-start gap-0.5 px-1 py-2.5">
                        <span className="font-semibold">{u.service}</span>
                        <span className="text-sm text-secondary">
                          {[t.clients.unitsLeft(f.units(u.left, u.unit), u.unit === "15min" ? f.units(u.left / 4, "hour") : undefined), t.clients.until(f.shortDay(u.endDate))].join(" · ")}
                        </span>
                      </ListRow>
                    ))}
                  </List>
                )}
              </CardBody>
            </Card>
          </div>
          <div className="flex min-w-0 flex-col gap-4 md:gap-5 lg:order-1">
            {k.plan ? (
              <PlanSteps plan={k.plan} fullHref={`/plans/${k.plan.id}?from=/individuals/${id}`} />
            ) : (
              <Card>
                <CardBody>
                  <Heading level={2} size={6}>{t.clients.steps}</Heading>
                  <p className="text-sm text-secondary">{t.clients.noPlan}</p>
                </CardBody>
              </Card>
            )}

            {notes && <NotesCard notes={notes} base={`/individuals/${id}`} words={words} />}

            {/* Coming and past visits side by side on a wide screen, where each list still keeps a date on one line. */}
            <div className="grid grid-cols-1 gap-4 md:gap-5 2xl:grid-cols-2 2xl:items-start">
              <Card>
                <CardBody className="gap-1">
                  <Heading level={2} size={6}>{t.clients.upcoming}</Heading>
                  {visitList(k.upcoming, t.clients.noUpcoming, t.clients.upcoming)}
                </CardBody>
              </Card>

              <Card>
                <CardBody className="gap-1">
                  <Heading level={2} size={6}>{t.clients.recent}</Heading>
                  {visitList(k.recent, t.clients.noRecent, t.clients.recent)}
                </CardBody>
              </Card>
            </div>
          </div>

        </div>
      </main>
    </>
  );
}
