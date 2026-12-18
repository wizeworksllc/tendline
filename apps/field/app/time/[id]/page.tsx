import { notFound } from "next/navigation";
import { Alert, AlertDescription, Card, CardBody } from "@wizeworks/silicaui-react";
import { hoursWords } from "@tendline/i18n";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { getMyTime } from "../data";
import { TimeForm } from "../time-form";

export async function generateMetadata() {
  const { lang } = await getWords();
  return { title: hoursWords(lang).time.editTitle };
}

/** TIME-01, TIME-03: fix an entry not yet approved; saving sends it to the supervisor again. */
export default async function TimeEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, { lang, f }] = await Promise.all([getMyTime(), getWords()]);
  const entry = mine.items.find((e) => e.id === id && e.status !== "approved");
  if (!entry) notFound();
  const w = hoursWords(lang).time;
  return (
    <>
      <AppBar start={<BackLink href="/time" label={w.mine} />} title={w.editTitle} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <p className="text-sm text-secondary md:text-base">{w.editText}</p>
        {entry.status === "sent_back" && entry.decided && (
          <Alert color="warning" variant="soft">
            <AlertDescription>
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold">{w.sentBackBy(entry.decided.by?.name ?? null, f.shortDay(entry.decided.on))}</span>
                {entry.decided.note && <span>{entry.decided.note}</span>}
              </span>
            </AlertDescription>
          </Alert>
        )}
        <Card>
          <CardBody>
            <TimeForm kinds={mine.kinds} clients={mine.clients} today={mine.today} entry={entry} />
          </CardBody>
        </Card>
      </main>
    </>
  );
}
