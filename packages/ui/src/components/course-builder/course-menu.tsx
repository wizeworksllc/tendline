"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { CourseEditor } from "@tendline/contracts";
import { courseBuilderWords, localize } from "@tendline/i18n";
import { ConsequenceDialog, type ConsequenceLine } from "../consequence-dialog/consequence-dialog";
import { MoreMenu, type MoreItem } from "../more-menu/more-menu";
import type { BuilderApp } from "./app";

export type MenuCourse = Pick<CourseEditor, "id" | "title" | "status" | "changed">;

/** Retire: how many people lose the course is read when the dialog opens. */
function RetireDialog({ course, app, open, onOpenChange }: { course: MenuCourse; app: BuilderApp; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = courseBuilderWords(app.lang).build;
  return (
    <AskFirst
      open={open}
      onOpenChange={onOpenChange}
      title={t.retireTitle(localize(course.title, app.lang))}
      read={async () => {
        const seen = await app.actions.look(course.id);
        if (!seen.ok) return seen.error;
        return [
          { tone: "main", result: t.retireMain, detail: t.retireMainText },
          ...(seen.value.taking ? [{ tone: "resolve" as const, result: t.retireResolve(seen.value.taking), detail: t.retireResolveText }] : []),
          { tone: "none", result: t.retireNone, detail: t.retireNoneText },
        ];
      }}
      confirmLabel={t.retireConfirm}
      pendingLabel={t.retiring}
      cancelLabel={t.keep}
      loadingLabel={courseBuilderWords(app.lang).publish.checking}
      run={() => app.actions.retire(course.id)}
      done={() => app.go("/training")}
    />
  );
}

/** A consequence dialog that reads what will change once it is open, then does it. */
export function AskFirst({
  open,
  onOpenChange,
  title,
  read,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  loadingLabel,
  run,
  done,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The effects, or why they could not be read. */
  read: () => Promise<ConsequenceLine[] | string>;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel: string;
  loadingLabel: string;
  run: () => Promise<string | null>;
  done: () => void;
}) {
  const [lines, setLines] = useState<ConsequenceLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  // Read once for each opening, while the dialog shows its shape.
  useEffect(() => {
    if (!open) return;
    let closed = false;
    setLines(null);
    setError(null);
    void latest.current().then((seen) => {
      if (closed) return;
      if (typeof seen === "string") setError(seen);
      else setLines(seen);
    });
    return () => {
      closed = true;
    };
  }, [open]);
  return (
    <ConsequenceDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      lines={lines}
      error={error}
      confirmLabel={confirmLabel}
      pendingLabel={pendingLabel}
      cancelLabel={cancelLabel}
      loadingLabel={loadingLabel}
      pending={pending}
      onConfirm={() =>
        start(async () => {
          const refused = await run();
          if (refused) return setError(refused);
          onOpenChange(false);
          done();
        })
      }
    />
  );
}

/** A course's rare actions, behind More: drop the saved changes, or retire it. `more` puts an app's own items first. */
export function CourseMenu({ course, app, more = [], onDiscarded }: { course: MenuCourse; app: BuilderApp; more?: MoreItem[]; onDiscarded?: () => void }) {
  const w = courseBuilderWords(app.lang);
  const t = w.build;
  const [asking, setAsking] = useState<"discard" | "retire" | null>(null);
  if (course.status === "retired") return null;
  return (
    <>
      <MoreMenu
        label={w.more}
        items={[
          ...more,
          ...(course.changed ? [{ label: t.discard, danger: true, onSelect: () => setAsking("discard") }] : []),
          { label: t.retire, danger: true, onSelect: () => setAsking("retire") },
        ]}
      />
      <RetireDialog course={course} app={app} open={asking === "retire"} onOpenChange={(on) => setAsking(on ? "retire" : null)} />
      <AskFirst
        open={asking === "discard"}
        onOpenChange={(on) => setAsking(on ? "discard" : null)}
        title={t.discardTitle}
        read={async () => [
          { tone: "main", result: t.discardMain, detail: t.discardMainText },
          { tone: "none", result: t.discardNone, detail: t.discardNoneText },
        ]}
        confirmLabel={t.discardConfirm}
        pendingLabel={t.discarding}
        cancelLabel={t.keep}
        loadingLabel=""
        run={() => app.actions.discard(course.id)}
        done={() => (onDiscarded ? onDiscarded() : app.refresh())}
      />
    </>
  );
}
