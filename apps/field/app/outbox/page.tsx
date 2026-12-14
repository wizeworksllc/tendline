import { AppBar } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { outboxPreviewAllowed } from "@/lib/outbox-preview";
import { Outbox } from "./outbox";

export async function generateMetadata() {
  return { title: (await getWords()).t.outbox.title };
}

/**
 * VISIT-06: the outbox. This page's HTML holds no client details: everything
 * on it is read on the phone from the encrypted outbox. That is why the service
 * worker may keep it, to open with no signal. On dev only, `?preview=1` shows
 * made-up items instead of the device's own, for the page review (PLAT-08).
 */
export default async function OutboxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { t } = await getWords();
  const preview = outboxPreviewAllowed(process.env, (await searchParams).preview);
  return (
    <>
      <AppBar start={<BackLink href="/" label={t.outbox.backToToday} />} title={t.outbox.title} />
      <Outbox preview={preview} />
    </>
  );
}
