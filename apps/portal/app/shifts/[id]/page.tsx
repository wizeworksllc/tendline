import type { Metadata } from "next";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import { READING, TopBar } from "@/components/top-bar";
import { words } from "@/lib/lang";
import { PAGE } from "@/lib/page";
import { signedIn } from "@/lib/session";
import { dayParam, shiftIn } from "../roster";
import { shiftName, shiftWhen } from "../shift-text";
import { ShiftActions } from "./shift-actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.shiftTitle };
}

/** PORTAL-04: one shift, opened from the roster's week (`from`), with Change and Remove. Back goes to that week. */
export default async function ShiftPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const me = await signedIn();
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const { roster, shift } = await shiftIn(id, dayParam(from));
  const { lang, t } = await words(me);
  const when = shiftWhen(shift, lang, t);
  const place = roster.facilities.length > 1 ? roster.facilities.find((f) => f.id === shift.facilityId)?.name : undefined;
  return (
    <>
      <TopBar back={{ href: `/shifts?from=${roster.from}`, label: t.back }} title={t.shiftTitle} className={READING} />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:max-w-xl`}>
        <Card>
          <CardBody className="gap-1">
            <p className="text-xl font-semibold">{shift.name}</p>
            <p>{when.day}</p>
            <p className="text-secondary">
              {when.from} – {when.to}
              {place && ` · ${place}`}
            </p>
          </CardBody>
        </Card>
        <ShiftActions lang={lang} shift={shift} named={shiftName(shift, lang, t)} changeHref={`/shifts/${shift.id}/change?from=${roster.from}`} />
      </main>
    </>
  );
}
