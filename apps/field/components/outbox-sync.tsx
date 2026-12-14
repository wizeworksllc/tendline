"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useToast } from "@wizeworks/silicaui-react";
import { SyncButton, SyncNotice, type SyncStatus } from "@tendline/ui/sync-card";
import { useWords } from "@/components/lang";
import { isOffline, listOutbox, markOffline, OUTBOX_EVENT, sendOutbox, syncTimes, type OutboxEntry } from "@/lib/outbox";
import { syncStatus } from "./sync-status";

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

/** The sync card's words for this device, or null until the outbox is read. */
export function useSyncStatus(): SyncStatus | null {
  const { t, f } = useWords();
  const sync = useSync();
  return sync.entries ? syncStatus({ ...sync, entries: sync.entries }, t.outbox.sync, f) : null;
}

/** The phone's top bar on a main screen, under 1024 px: the sync icon alone, opening the outbox. From there the sidebar's card says it. */
export function SyncState() {
  const status = useSyncStatus();
  return status && <SyncButton status={status} linkAs={Link} className="lg:hidden" />;
}

/** On a main screen under 1024 px: the sync card right under the top bar while something waits or was refused. */
export function OutboxNotice() {
  return <SyncNotice status={useSyncStatus()} linkAs={Link} className="lg:hidden" />;
}
