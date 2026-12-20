import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CRISIS_CALLS_PAGE } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { CallRows } from "../call-rows";
import { myCalls, onCallNow } from "../data";

export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.allYourCalls };
}

/** CRISIS-02: every crisis call the reader took, newest first. */
export default async function MyCallsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const [list, week, words] = await Promise.all([myCalls(page), onCallNow(), getWords()]);
  const w = words.t.crisis;
  return (
    <>
      <AppBar start={<BackLink href="/crisis" label={w.backToLine} />} title={w.allYourCalls} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.yourCallsText}</p>
        <Card>
          <CardBody>
            {list.items.length ? (
              <CallRows calls={list.items} today={week.today.day} words={words} whole />
            ) : (
              <EmptyState icon={<PhoneCall aria-hidden />} title={w.noCalls} description={w.noCallsText} />
            )}
          </CardBody>
        </Card>
        <Pager page={list.page} pageSize={CRISIS_CALLS_PAGE} total={list.counts.all} />
      </main>
    </>
  );
}
