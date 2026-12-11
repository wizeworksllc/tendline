"use client";

import { useRef } from "react";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  Button,
  Skeleton,
} from "@wizeworks/silicaui-react";
import { CircleAlert } from "../../icons.ts";

// The consequence confirm (components.md, ConsequenceDialog): before a
// far-reaching action such as signing, the person sees what it will change,
// as the server worked it out, and what it will not.

/** main: what the action does. resolve: something that needs sorting out. none: what does not change. */
export type ConsequenceTone = "main" | "resolve" | "none";

/** One effect: a short bold result and a plain detail. */
export interface ConsequenceLine {
  tone: ConsequenceTone;
  result: string;
  detail: string;
}

/** Graphite for a main effect, amber for something to resolve, grey for nothing else. */
const DOT: Record<ConsequenceTone, string> = { // slop-ok: CSS classes for each tone, not words
  main: "bg-base-content",
  resolve: "bg-warning",
  none: "bg-base-content/30",
};

/** The list of effects, in the order the server gave them. */
export function ConsequenceList({ lines }: { lines: ConsequenceLine[] }) {
  return (
    <ul className="flex flex-col gap-3" data-consequences="">
      {lines.map((l) => (
        <li key={`${l.tone}:${l.result}`} className="flex items-start gap-3" data-tone={l.tone}>
          <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${DOT[l.tone]}`} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <strong className="font-semibold">{l.result}</strong>
            <span className="text-sm text-base-content/70">{l.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What the dialog shows under its title: the effects, a loading shape, and any error. */
export function ConsequenceBody({ lines, error, loadingLabel }: { lines: ConsequenceLine[] | null; error: string | null; loadingLabel: string }) {
  return (
    <div className="flex flex-col gap-4">
      {lines ? (
        <ConsequenceList lines={lines} />
      ) : (
        !error && (
          <div aria-busy="true" className="flex flex-col gap-3">
            <span className="text-sm text-base-content/70">{loadingLabel}</span>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-4/5" />
            <Skeleton className="h-10 w-3/5" />
          </div>
        )
      )}
      {error && (
        <Alert color="error" variant="soft" role="alert">
          <CircleAlert aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

export interface ConsequenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The question, naming the object: "Sign the note for Camila M.?" */
  title: string;
  /** From the server's impact read; null while it loads. */
  lines: ConsequenceLine[] | null;
  /** Why the impact could not be read, or why the action failed. */
  error: string | null;
  /** The outcome of going ahead: "Sign and submit". Never Yes or OK. */
  confirmLabel: string;
  /** Shown on the confirm button while the action runs: "Signing…". */
  pendingLabel: string;
  /** The outcome of stopping: "Keep editing". It has focus when the dialog opens. */
  cancelLabel: string;
  loadingLabel: string;
  pending: boolean;
  onConfirm: () => void;
}

/**
 * A Silica AlertDialog with the effects listed. Clicking outside never closes
 * it; Escape and the cancel button do, except while the action runs. The
 * confirm button waits for the effects, so nobody confirms what they have not seen.
 */
export function ConsequenceDialog(p: ConsequenceDialogProps) {
  const safe = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open={p.open} onOpenChange={(next) => !p.pending && p.onOpenChange(next)}>
      <AlertDialogContent initialFocus={safe} className="w-full max-w-[460px]">
        <AlertDialogTitle>{p.title}</AlertDialogTitle>
        <AlertDialogDescription render={<div />} className="mt-3">
          <ConsequenceBody lines={p.lines} error={p.error} loadingLabel={p.loadingLabel} />
        </AlertDialogDescription>
        <AlertDialogFooter className="mt-5 flex-wrap">
          <Button ref={safe} onClick={() => p.onOpenChange(false)} disabled={p.pending}>
            {p.cancelLabel}
          </Button>
          <Button color="primary" onClick={p.onConfirm} disabled={p.pending || !p.lines}>
            {p.pending ? p.pendingLabel : p.confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
