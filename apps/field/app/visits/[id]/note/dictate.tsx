"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useEffect, useRef, useState } from "react";
import { AlertContent, AlertTitle, Button } from "@wizeworks/silicaui-react";
import { VOICE_NOTE_LIMITS, type ApiError, type VoiceNoteResult } from "@tendline/contracts";
import { Mic, Square } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

type State = { at: "idle" } | { at: "recording"; seconds: number } | { at: "sending" } | { at: "done"; filled: number } | { at: "failed"; message: string };

/** The first recording format this phone's browser can make. */
const formatOf = () => ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";

/**
 * VISIT-13 (AI pack): the consultant talks instead of typing. The recording
 * goes up when they stop; the answers come back in the note's empty fields.
 * Nothing is kept on the phone. `flush` saves typing that has not gone yet.
 */
export function Dictate({ visitId, flush, onFilled }: { visitId: string; flush: () => Promise<unknown>; onFilled: (result: VoiceNoteResult) => void }) {
  const { t, lang } = useWords();
  const w = t.note;
  const [state, setState] = useState<State>({ at: "idle" });
  const [can, setCan] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  // Only where the browser can record: decided after the page loads, so the server and phone agree first.
  useEffect(() => setCan(typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)), []);
  useEffect(
    () => () => {
      if (tick.current) clearInterval(tick.current);
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  async function send(audio: Blob, type: string) {
    setState({ at: "sending" });
    try {
      await flush();
      const form = new FormData();
      form.set("audio", new File([audio], `note.${type.includes("mp4") ? "m4a" : type.split("/")[1]}`, { type }));
      form.set("language", lang);
      const res = await fetch(`/visits/${encodeURIComponent(visitId)}/note/voice`, { method: "POST", body: form });
      const body = (await res.json()) as VoiceNoteResult & ApiError;
      if (!res.ok) return setState({ at: "failed", message: res.status === 400 ? body.error.message : w.voiceFailed });
      onFilled(body);
      setState({ at: "done", filled: body.filled.length });
    } catch {
      setState({ at: "failed", message: w.voiceFailed });
    }
  }

  async function start() {
    if (!navigator.onLine) return setState({ at: "failed", message: w.voiceOffline });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setState({ at: "failed", message: w.voiceNoMic });
    }
    const type = formatOf();
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    rec.onstop = () => {
      if (tick.current) clearInterval(tick.current);
      stream.getTracks().forEach((track) => track.stop());
      const kind = (rec.mimeType || type || "audio/webm").split(";")[0]!;
      void send(new Blob(parts, { type: kind }), kind);
    };
    recorder.current = rec;
    rec.start();
    setState({ at: "recording", seconds: 0 });
    const began = Date.now();
    tick.current = setInterval(() => {
      const seconds = Math.floor((Date.now() - began) / 1000);
      // Five minutes at most: it stops and fills the note on its own.
      if (seconds >= VOICE_NOTE_LIMITS.seconds) rec.stop();
      else setState({ at: "recording", seconds });
    }, 500);
  }

  if (!can) return null;
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <div className="flex flex-col gap-2">
      {state.at === "recording" ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" color="primary" onClick={() => recorder.current?.stop()}>
            <Square aria-hidden />
            {w.stop}
          </Button>
          <span className="text-sm font-medium tabular-nums" role="status">
            <span aria-hidden className="me-1.5 inline-block size-2 rounded-full bg-error align-middle" />
            {w.recording(clock(state.seconds))}
          </span>
        </div>
      ) : (
        <Button type="button" className="self-start" loading={state.at === "sending"} onClick={() => void start()}>
          <Mic aria-hidden />
          {state.at === "sending" ? w.sendingVoice : w.dictate}
        </Button>
      )}
      {state.at === "idle" && <p className="text-sm text-secondary">{w.dictateHint}</p>}
      <div aria-live="polite">
        {state.at === "done" && (
          <PageNote color={state.filled ? "success" : "info"}>
            <AlertContent>
              <AlertTitle>{state.filled ? w.voiceFilled(state.filled) : w.voiceNothing}</AlertTitle>
            </AlertContent>
          </PageNote>
        )}
        {state.at === "failed" && (
          <PageNote color="error" role="alert">
            <AlertContent>
              <AlertTitle>{state.message}</AlertTitle>
            </AlertContent>
          </PageNote>
        )}
      </div>
    </div>
  );
}
