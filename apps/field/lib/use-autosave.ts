"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SyncKind } from "@tendline/contracts";
import { listOutbox, OUTBOX_EVENT } from "./outbox";
import type { Sent } from "./send-or-queue";

/** A short pause after the last tap before the data is sent, so a run of taps is one save. */
const SAVE_AFTER_MS = 800;

export type Saving = "saved" | "pending" | "saving" | "queued" | { error: string };

/**
 * Data taken by taps (VISIT-08, GOAL-02): it saves a moment after the last
 * change, waits on the phone with no signal (VISIT-06), and goes out at once
 * when the person leaves the screen before the moment is over.
 */
export function useAutosave<T>(initial: T, kind: SyncKind, visitId: string, failed: string, send: (value: T) => Promise<Sent<{ error: string | null }>>) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState<Saving>("saved");
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = useRef(0);
  const last = useRef<Promise<boolean>>(Promise.resolve(true));
  const sender = useRef(send);
  useEffect(() => {
    sender.current = send;
  });

  const sendNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const mine = ++run.current;
    setSaving("saving");
    const sent = await sender.current(latest.current);
    const error = sent.queued ? null : sent.result ? sent.result.error : failed;
    // A newer save may be on its way: then that one says how it went.
    if (mine === run.current) setSaving(error !== null ? { error } : sent.queued ? "queued" : "saved");
    return error === null;
  }, [failed]);
  const save = useCallback(() => (last.current = sendNow()), [sendNow]);

  const change = useCallback(
    (f: (now: T) => T) => {
      latest.current = f(latest.current);
      setValue(latest.current);
      setSaving("pending");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
    },
    [save],
  );

  /** Send now what still waits for its moment, or what failed, and wait for a save under way. False when it did not save. */
  const flush = useCallback(async () => (!timer.current && (await last.current) ? true : save()), [save]);
  useEffect(
    () => () => {
      if (timer.current) void save();
    },
    [save],
  );

  // Do not lose taps when the phone leaves the app.
  useEffect(() => {
    if (saving !== "pending" && saving !== "saving") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);

  // When waiting data leaves the phone, say so, or why the office refused it.
  useEffect(() => {
    if (saving !== "queued") return;
    const check = () =>
      void listOutbox().then((all) => {
        const mine = all.find((i) => i.item.kind === kind && i.item.visitId === visitId);
        if (!mine) setSaving("saved");
        else if (mine.refused) setSaving({ error: mine.refused });
      });
    window.addEventListener(OUTBOX_EVENT, check);
    return () => window.removeEventListener(OUTBOX_EVENT, check);
  }, [saving, kind, visitId]);

  return { value, saving, change, flush };
}
