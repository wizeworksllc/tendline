"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CrisisKeep } from "@tendline/i18n";
import { carryTo, crisisDraftId, isCrisisDraft, LEFT_OPEN_MS, reopened, type CrisisDraft } from "./crisis-call";
import { dropDraft, keepDraft, listDrafts, readDraft } from "./outbox";

/** The open call this screen goes on with: the one about this individual, else a live one that was about someone else, else the new one. */
async function find(fresh: CrisisDraft): Promise<CrisisDraft> {
  const id = crisisDraftId(fresh.clientId);
  const now = Date.now();
  const own = await readDraft<CrisisDraft>(id);
  if (own?.value.by === fresh.by) {
    const d = reopened({ ...fresh, ...own.value }, own.at, now);
    return fresh.phoneCall && !d.phoneCall ? { ...d, phoneCall: fresh.phoneCall, when: fresh.when } : d;
  }
  const live = (await listDrafts<CrisisDraft>(isCrisisDraft)).find(
    ({ value: v }) => v.by === fresh.by && v.stage === "call" && now - v.openedAt < LEFT_OPEN_MS && (!fresh.phoneCall || fresh.phoneCall.id === v.phoneCall?.id),
  );
  if (!live) return fresh;
  const moved = carryTo({ ...fresh, ...live.value }, fresh);
  await keepDraft(id, moved);
  await dropDraft(live.id);
  return moved;
}

/**
 * CRISIS-02: the call being taken, kept encrypted on this device from the first
 * second and after every change, so it can be opened again whatever happens to
 * this page. One write at a time: what changed during one goes in the next.
 * With storage off or full the call lives on this screen only, and it says so.
 */
export function useCrisisDraft(start: () => CrisisDraft) {
  const [call, setCall] = useState(start);
  const [keep, setKeep] = useState<CrisisKeep>("device");
  const [kept, setKept] = useState(false);
  const id = useRef(crisisDraftId(call.clientId)).current;
  const first = useRef(call);
  const latest = useRef(call);
  latest.current = call;
  // Looked up once: finding moves a call from one person to the next, so a second look would miss it.
  const found = useRef<Promise<CrisisDraft> | null>(null);
  const ready = useRef(false);
  const over = useRef(false);
  const writing = useRef(false);
  const written = useRef<CrisisDraft | null>(null);

  const save = useCallback(async () => {
    if (!ready.current || over.current || writing.current) return;
    writing.current = true;
    try {
      while (!over.current && written.current !== latest.current) {
        const next = latest.current;
        await keepDraft(id, next);
        written.current = next;
        setKept(true);
      }
    } catch {
      setKeep("screen");
    } finally {
      writing.current = false;
    }
  }, [id]);

  useEffect(() => {
    let gone = false;
    found.current ??= find(first.current);
    found.current.then(
      (d) => {
        if (gone) return;
        latest.current = d;
        setCall(d);
        ready.current = true;
        void save();
      },
      () => !gone && setKeep("screen"),
    );
    return () => {
      gone = true;
    };
  }, [save]);

  useEffect(() => void save(), [call, save]);

  return {
    call,
    keep,
    /** The device holds what was typed. */
    kept,
    set: (patch: Partial<CrisisDraft>) => setCall((d) => ({ ...d, ...patch })),
    /** Saved or discarded: nothing stays on the device. */
    drop: async () => {
      over.current = true;
      // A write that was under way would put it back.
      while (writing.current) await new Promise((r) => setTimeout(r, 20));
      // With storage off there is nothing to drop.
      if (keep === "device") await dropDraft(id);
    },
  };
}
