"use client";

import { PageNote } from "@tendline/ui/page-note";
import { PAGE } from "@/components/app-bar";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertContent, AlertDescription, AlertTitle, Badge, Button, Card, CardBody, EmptyState, Heading, List, ListRow, Skeleton } from "@wizeworks/silicaui-react";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import type { CheckInRequest } from "@tendline/contracts";
import type { FieldFormat, FieldWords } from "@tendline/i18n";
import { CircleCheck, CloudOff, Inbox, Lock } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { useSync } from "@/components/outbox-sync";
import { at } from "@/components/sync-status";
import { locate } from "@/lib/geo";
import { isOffline, queue, removeFromOutbox, sendOutbox, whyRefused, type OutboxEntry } from "@/lib/outbox";
import { previewEntries } from "@/lib/outbox-preview";

/**
 * What an item is, in the reader's words, from its kind (VISIT-11). An item of a
 * kind this app no longer knows shows the words it was saved with.
 */
const whatOf = (e: OutboxEntry, t: FieldWords) =>
  e.item.kind === "check_in" && (e.item.body as Partial<CheckInRequest>).method === "manual"
    ? t.outbox.manualCheckIn
    : (t.outbox.kind[e.item.kind] ?? e.label.what ?? "");

/** The check-out that ends each kind of check-in: a visit's, or a facility session's (VISIT-10). */
const ENDS = { check_in: "check_out", session_check_in: "session_check_out" } as const;
const ended = (kind: string) => (kind in ENDS ? ENDS[kind as keyof typeof ENDS] : null);

/** A visit or session checked into on this phone with no signal, and not yet checked out of here. */
function underWay(entries: OutboxEntry[]) {
  return entries.filter((e) => {
    const out = ended(e.item.kind);
    return out !== null && !e.refused && !entries.some((x) => x.item.kind === out && x.item.visitId === e.item.visitId);
  });
}

/**
 * VISIT-06: what waits on this phone to send, read from the encrypted outbox.
 * A visit checked into here can be ended here too, so a visit with no signal
 * from start to end still gets its check-out. The server's HTML holds no client
 * details, so this is the one screen the phone keeps for when there is no signal.
 * `preview` (dev only, PLAT-08) shows made-up items held in memory: Send now,
 * End visit and Remove then change nothing and send nothing.
 */
export function Outbox({ preview = false }: { preview?: boolean }) {
  const { lang, t, f } = useWords();
  const sync = useSync();
  const sample = useMemo(() => (preview ? previewEntries() : null), [preview]);
  const entries = sample ?? sync.entries;
  const [online, setOnline] = useState(true);
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<OutboxEntry | null>(null);

  useEffect(() => {
    const read = () => setOnline(navigator.onLine);
    read();
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);

  async function sendNow() {
    if (preview) return;
    setError(null);
    setSending(true);
    try {
      await sendOutbox();
    } catch (e) {
      if (!isOffline(e)) throw e;
      setError(t.outbox.stillOffline);
    } finally {
      setSending(false);
    }
  }

  async function endVisit(e: OutboxEntry) {
    if (preview) return;
    setEnding(e.item.visitId);
    const where = await locate();
    await queue(ended(e.item.kind) ?? "check_out", e.item.visitId, { point: where.point, deviceTime: new Date().toISOString() }, { client: e.label.client });
    setEnding(null);
  }

  if (entries === null) {
    return (
      <main className={`${PAGE} flex flex-col gap-page pb-32`} aria-busy="true">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  const waiting = entries.filter((e) => !e.refused);
  const refused = entries.filter((e) => e.refused);
  const visits = underWay(entries);
  // From a laptop, what needs the consultant (no signal, a visit to end, refused items) sits beside the list waiting to send.
  const side = !online || visits.length > 0 || refused.length > 0;
  const since = sync.offlineSince !== null ? t.outbox.sync.offlineSince(at(sync.offlineSince, f)) : null;

  return (
    <>
      <main className={`${PAGE} flex flex-col gap-page ${waiting.length > 0 ? "pb-6" : "pb-28"} lg:pb-12 ${side ? "lg:grid lg:grid-cols-2 lg:items-start lg:gap-page" : ""}`}>
        {side && (
          <div className="flex min-w-0 flex-col gap-4">
            {!online && (
              <PageNote color="warning" icon={<CloudOff aria-hidden />}>
                <AlertContent>
                  <AlertTitle>{t.outbox.noSignal}</AlertTitle>
                  <AlertDescription>
                    {since !== null && <>{/\.$/.test(since) ? since : `${since}.`} </>}
                    {t.outbox.noSignalText}
                  </AlertDescription>
                </AlertContent>
              </PageNote>
            )}

            {visits.map((e) => (
              <Card key={e.id} className="border-primary">
                <CardBody className="gap-3">
                  <div className="flex flex-col">
                    <span className="text-xl font-semibold">{e.label.client}</span>
                    <span className="text-sm text-secondary">{t.outbox.checkedInHere(at(e.item.at, f))}</span>
                  </div>
                  <Button color="primary" size="lg" onClick={() => endVisit(e)} disabled={ending === e.item.visitId}>
                    {ending === e.item.visitId ? t.outbox.locating : t.outbox.endVisit}
                  </Button>
                </CardBody>
              </Card>
            ))}

            {refused.length > 0 && (
              <Card>
                <CardBody className="gap-1 pb-2">
                  <Heading level={2} size={6}>{t.outbox.notAccepted}</Heading>
                  <p className="text-sm text-secondary">{t.outbox.notAcceptedText}</p>
                  <List className="-mx-1">
                    {refused.map((e) => (
                      <ListRow key={e.id} className="flex-col items-stretch gap-2 px-1 py-3">
                        <span className="flex flex-col">
                          <span className="font-semibold">{whatOf(e, t)} · {e.label.client}</span>
                          <span className="text-sm text-secondary">{f.label(at(e.item.at, f))}</span>
                          <span className="text-sm text-error">{whyRefused(e, lang, t.outbox)}</span>
                        </span>
                        <Button size="sm" className="min-h-11 self-start" onClick={() => setRemoving(e)}>{t.outbox.remove}</Button>
                      </ListRow>
                    ))}
                  </List>
                </CardBody>
              </Card>
            )}
          </div>
        )}

        <div className="flex min-w-0 flex-col gap-4">
          {waiting.length > 0 ? (
            <Card>
              <CardBody className="gap-1 pb-2">
                <Heading level={2} size={6}>{t.outbox.title}</Heading>
                {sync.lastSent !== null && <p className="text-sm text-secondary">{t.outbox.sync.lastSent(at(sync.lastSent, f))}</p>}
                <List className="-mx-1">
                  {waiting.map((e) => (
                    <ListRow key={e.id} className="items-center justify-between gap-3 px-1 py-3">
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold">{whatOf(e, t)}</span>
                        <span className="text-sm text-secondary">{e.label.client} · {at(e.item.at, f)}</span>
                      </span>
                      <Badge variant="soft" color="warning" className="shrink-0">{t.outbox.waiting}</Badge>
                    </ListRow>
                  ))}
                </List>
              </CardBody>
            </Card>
          ) : (
            refused.length === 0 && (
              <Card>
                <CardBody>
                  <EmptyState
                    icon={<CircleCheck aria-hidden />}
                    title={t.outbox.allSent}
                    description={t.outbox.allSentText}
                    actions={<Link href="/" className="btn">{t.outbox.backToToday}</Link>}
                  />
                  {sync.lastSent !== null && <p className="text-center text-sm text-secondary">{t.outbox.sync.lastSent(at(sync.lastSent, f))}</p>}
                </CardBody>
              </Card>
            )
          )}

          {entries.length > 0 && (
            <p className="flex items-start gap-2 text-sm text-secondary">
              <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t.outbox.sync.encrypted}
            </p>
          )}
        </div>
      </main>

      {waiting.length > 0 && (
        <ActionFooter dock>
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          {!error && !online && <p className="text-sm text-secondary">{t.outbox.sendsWithSignal}</p>}
          <Button size="lg" className="w-full md:w-auto md:px-8" onClick={sendNow} disabled={sending || !online}>
            <Inbox aria-hidden />
            {sending ? t.outbox.sending : t.outbox.sendNow}
          </Button>
        </ActionFooter>
      )}

      <ConsequenceDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing ? t.outbox.removeTitle(whatOf(removing, t), removing.label.client) : ""}
        lines={removing ? removeLines(removing, t, f) : null}
        error={null}
        pending={false}
        onConfirm={() => (preview ? setRemoving(null) : void removeFromOutbox(removing!.id).then(() => setRemoving(null)))}
        confirmLabel={t.outbox.remove}
        cancelLabel={t.outbox.keep}
        pendingLabel={t.outbox.removing}
        loadingLabel=""
      />
    </>
  );
}

function removeLines(e: OutboxEntry, t: FieldWords, f: FieldFormat): ConsequenceLine[] {
  return [
    { tone: "main", result: t.outbox.deleted, detail: t.outbox.deletedText(whatOf(e, t), at(e.item.at, f)) },
    { tone: "resolve", result: t.outbox.officeNeeds, detail: t.outbox.officeNeedsText },
    { tone: "none", result: t.outbox.nothingElse, detail: t.outbox.nothingElseText },
  ];
}
