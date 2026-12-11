"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, useToast } from "@wizeworks/silicaui-react";
import { CloudOff } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { isOffline, listOutbox, OUTBOX_EVENT, sendOutbox, type OutboxEntry } from "@/lib/outbox";

const RETRY_MS = 60_000;

/**
 * VISIT-06: sends the outbox when the phone is online: on opening, when the
 * signal comes back, and every minute while something waits. Toasts carry
 * counts only, never a client (components.md, no PHI in toasts).
 */
export function OutboxSync() {
  const toast = useToast();
  const { t } = useWords();
  useEffect(() => {
    let busy = false;
    const go = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        const r = await sendOutbox();
        if (r.sent) toast.add({ title: t.outbox.sent(r.sent), description: t.outbox.sentText, type: "success" });
        if (r.refused) toast.add({ title: t.outbox.refused(r.refused), description: t.outbox.refusedText, type: "error", timeout: 0 });
      } catch (e) {
        // Still no connection: the next try sends it. Anything else is a real fault.
        if (!isOffline(e)) throw e;
      } finally {
        busy = false;
      }
    };
    void go();
    window.addEventListener("online", go);
    const timer = setInterval(go, RETRY_MS);
    return () => {
      window.removeEventListener("online", go);
      clearInterval(timer);
    };
  }, [toast, t]);
  return null;
}

/** The outbox as it is now, read again whenever it changes. Null until read. */
export function useOutbox(): OutboxEntry[] | null {
  const [entries, setEntries] = useState<OutboxEntry[] | null>(null);
  useEffect(() => {
    const read = () => void listOutbox().then(setEntries);
    read();
    window.addEventListener(OUTBOX_EVENT, read);
    return () => window.removeEventListener(OUTBOX_EVENT, read);
  }, []);
  return entries;
}

/** On a main screen: what waits to send, with a link to it. Nothing when the outbox is empty. */
export function OutboxNotice() {
  const { t } = useWords();
  const entries = useOutbox();
  if (!entries?.length) return null;
  const refused = entries.filter((e) => e.refused).length;
  return (
    <Alert color={refused ? "error" : "warning"} variant="soft">
      <CloudOff aria-hidden />
      <AlertContent>
        <AlertTitle>{refused ? t.outbox.refused(refused) : t.outbox.waits(entries.length)}</AlertTitle>
        <AlertDescription>
          {refused ? t.outbox.noticeRefused : t.outbox.noticeWaiting}{" "}
          <Link href="/outbox" className="link font-semibold">{t.outbox.open}</Link>
        </AlertDescription>
      </AlertContent>
    </Alert>
  );
}
