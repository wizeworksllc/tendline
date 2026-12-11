"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Status, useToast } from "@wizeworks/silicaui-react";
import { CloudOff } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { isOffline, listOutbox, markOffline, OUTBOX_EVENT, sendOutbox, syncTimes, type OutboxEntry } from "@/lib/outbox";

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
    const online = () => {
      markOffline(false);
      void go();
    };
    const offline = () => markOffline(true);
    if (!navigator.onLine) offline();
    else markOffline(false);
    void go();
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    const timer = setInterval(go, RETRY_MS);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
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

/** "08:04" from a moment, for f.clock. */
export const clockOf = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export interface Sync {
  /** Null until the outbox is read. */
  entries: OutboxEntry[] | null;
  online: boolean;
  lastSent: number | null;
  offlineSince: number | null;
}

/** The device's sync state: what waits, whether there is signal, and the times. Read again whenever the outbox changes. */
export function useSync(): Sync {
  const entries = useOutbox();
  const [state, setState] = useState(() => ({ online: true, lastSent: null as number | null, offlineSince: null as number | null }));
  useEffect(() => {
    const read = () => setState({ online: navigator.onLine, ...syncTimes() });
    read();
    window.addEventListener(OUTBOX_EVENT, read);
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener(OUTBOX_EVENT, read);
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);
  return { entries, ...state };
}

/** The one line that says how sending stands: words, a tone, and the outbox when something waits. */
export function syncLine(s: Sync, w: ReturnType<typeof useWords>["t"]["outbox"]["sync"], short = false) {
  const refused = s.entries?.filter((e) => e.refused).length ?? 0;
  const waiting = (s.entries?.length ?? 0) - refused;
  if (refused) return { text: w.refused(refused), tone: "error" as const, href: "/outbox" };
  if (waiting) return { text: w.waiting(waiting), tone: "warning" as const, href: "/outbox" };
  if (!s.online) return { text: w.offline, tone: "warning" as const };
  return { text: short ? w.synced : w.sent, tone: "success" as const };
}

/** The phone's top-bar sync state, under 1024 px. From there the sidebar's footer says it. */
export function SyncState() {
  const { t } = useWords();
  const sync = useSync();
  if (!sync.entries) return null;
  const line = syncLine(sync, t.outbox.sync, true);
  const inner = (
    <>
      <Status color={line.tone} size="sm" aria-hidden />
      {line.text}
    </>
  );
  const look = "flex min-h-11 shrink-0 items-center gap-1.5 text-sm lg:hidden";
  return line.href ? (
    <Link href={line.href} className={`${look} font-semibold text-base-content no-underline`}>
      {inner}
    </Link>
  ) : (
    <span role="status" className={`${look} text-base-content/70`}>
      {inner}
    </span>
  );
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
