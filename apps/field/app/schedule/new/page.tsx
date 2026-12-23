import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { CalendarDays } from "@tendline/ui/icons";
import { FormColumn, FormPage } from "@/components/record-parts";
import { api } from "@/lib/api";
import { dayParam } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { BookForm } from "./book-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.book.title };
}

/** The individuals the person may book (their own, with an open authorization), the facilities, and who may be booked. */
async function bookingOptions(): Promise<VisitOptions> {
  const res = await api("/visits/options");
  if (!res.ok) throw new Error(`GET /visits/options failed with ${res.status}`);
  return (await res.json()) as VisitOptions;
}

/**
 * SCHED-06 (D-126): the person books their own visits for the month ahead, one
 * at a time or weekly (SCHED-01). ?on= starts on a day; ?client= picks the individual.
 * D-131: a form page, one column of sections.
 */
export default async function BookVisitsPage({ searchParams }: { searchParams: Promise<{ on?: string; client?: string }> }) {
  const q = await searchParams;
  const [options, today, { t }, signed] = await Promise.all([bookingOptions(), readerToday(), getWords(), signedIn()]);
  const w = t.book;
  const asked = dayParam(q.on);
  const day = asked && asked >= today ? asked : today;
  // Only someone who delivers visits (a consultant or BCBA) is booked.
  const me = options.staff.find((s) => s.id === signed.id);
  const back = `/schedule?on=${day}`;
  return (
    <FormPage crumbs={[{ label: t.schedule.title, href: back }, { label: w.title }]} title={w.title} lede={w.lede}>
      <FormColumn>
        {me && options.clients.length > 0 ? (
          <BookForm options={options} staffId={me.id} day={day} today={today} clientId={options.clients.some((c) => c.id === q.client) ? q.client! : ""} back={back} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<CalendarDays aria-hidden />} title={w.noClients} description={w.noClientsText} />
            </CardBody>
          </Card>
        )}
      </FormColumn>
    </FormPage>
  );
}
