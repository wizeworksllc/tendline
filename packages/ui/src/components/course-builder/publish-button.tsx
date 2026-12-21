"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { CourseEditor } from "@tendline/contracts";
import { courseBuilderWords, localize } from "@tendline/i18n";
import { Send } from "../../icons";
import { courseHref, type BuilderApp } from "./app";
import { AskFirst } from "./course-menu";
import { publishLines } from "./lines";

/**
 * LMS-08: Publish asks first, with what the people who have the course will see
 * (OTrnPublish). `first` is an app's own dialog for the first time: the console also
 * asks who gets the course (OTrnConSend).
 */
export function PublishButton({ course, app, first }: { course: CourseEditor; app: BuilderApp; first?: (open: boolean, onOpenChange: (open: boolean) => void) => ReactNode }) {
  const t = courseBuilderWords(app.lang).publish;
  const [open, setOpen] = useState(false);
  const title = localize(course.title, app.lang);
  const must = course.gaps.some((g) => g.must);
  return (
    <>
      <Button type="button" color="primary" disabled={course.published && !course.changed} onClick={() => setOpen(true)}>
        <Send aria-hidden />
        {t.confirm}
      </Button>
      {first && !course.published && !must ? (
        first(open, setOpen)
      ) : (
        <AskFirst
          open={open}
          onOpenChange={setOpen}
          title={course.published ? t.again(title) : t.first(title)}
          read={async () => {
            if (must) return t.notYet;
            const seen = await app.actions.look(course.id);
            return seen.ok ? publishLines(seen.value, app.lang) : seen.error;
          }}
          confirmLabel={t.confirm}
          pendingLabel={t.publishing}
          cancelLabel={t.keepEditing}
          loadingLabel={t.checking}
          run={() => app.actions.publish(course.id)}
          done={() => app.go(courseHref(course.id))}
        />
      )}
    </>
  );
}
