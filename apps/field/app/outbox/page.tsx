import { AppBar } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { Outbox } from "./outbox";

export async function generateMetadata() {
  return { title: (await getWords()).t.outbox.title };
}

/**
 * VISIT-06: the outbox. This page's HTML holds no client details: everything
 * on it is read on the phone from the encrypted outbox. That is why the service
 * worker may keep it, to open with no signal.
 */
export default async function OutboxPage() {
  const { t } = await getWords();
  return (
    <>
      <AppBar start={<BackLink href="/" label={t.outbox.backToToday} />} title={t.outbox.title} />
      <Outbox />
    </>
  );
}
