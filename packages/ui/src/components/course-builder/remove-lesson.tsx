"use client";

import { useState, useTransition } from "react";
import type { CourseEditor, EditorLesson } from "@tendline/contracts";
import { courseBuilderWords } from "@tendline/i18n";
import { ConsequenceDialog, type ConsequenceLine } from "../consequence-dialog/consequence-dialog";
import type { BuilderApp } from "./app";
import { nameOf } from "./lines";
import { stopUpload } from "./upload-manager";

/** Asks before a lesson is taken out. `lesson` null keeps it closed. */
export function RemoveLesson({ course, lesson, app, onClose, onRemoved }: { course: CourseEditor; lesson: EditorLesson | null; app: BuilderApp; onClose: () => void; onRemoved: () => void }) {
  const t = courseBuilderWords(app.lang).build;
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const lines: ConsequenceLine[] = [
    { tone: "main", result: t.removeMain, detail: course.published ? t.removeMainLive : t.removeMainDraft },
    ...(course.published ? [{ tone: "none" as const, result: t.removeNone, detail: t.removeNoneText }] : []),
  ];
  return (
    <ConsequenceDialog
      open={!!lesson}
      onOpenChange={(open) => {
        if (open) return;
        setError(null);
        onClose();
      }}
      title={lesson ? t.removeTitle(nameOf(lesson, app.lang)) : ""}
      lines={lines}
      error={error}
      confirmLabel={t.removeConfirm}
      pendingLabel={t.removing}
      cancelLabel={t.keep}
      loadingLabel=""
      pending={pending}
      onConfirm={() =>
        start(async () => {
          if (!lesson) return;
          const refused = await app.actions.remove(course.id, lesson.id);
          if (refused) return setError(refused);
          stopUpload(lesson.id);
          onClose();
          onRemoved();
        })
      }
    />
  );
}
