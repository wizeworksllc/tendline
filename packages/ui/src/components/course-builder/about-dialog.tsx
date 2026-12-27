"use client";

import { PageNote } from "../page-note/page-note";
import { useState, useTransition } from "react";
import { Button, Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, Field, FieldControl, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { COURSE_LIMITS as L, type CourseEditor } from "@tendline/contracts";
import { courseBuilderWords } from "@tendline/i18n";
import type { BuilderApp } from "./app";

/** The course's name and what it is about, in both languages. */
export function AboutDialog({ course, app, open, onOpenChange }: { course: CourseEditor; app: BuilderApp; open: boolean; onOpenChange: (open: boolean) => void }) {
  const w = courseBuilderWords(app.lang);
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={onOpenChange}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.build.editTitle}</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so each opening starts from what is saved. */}
        {open && <AboutForm course={course} app={app} onSaved={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function AboutForm({ course, app, onSaved }: { course: CourseEditor; app: BuilderApp; onSaved: () => void }) {
  const w = courseBuilderWords(app.lang);
  const [v, setV] = useState({ name: course.title.en, nameEs: course.title.es ?? "", about: course.summary.en ?? "", aboutEs: course.summary.es ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (key: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [key]: e.target.value }));
  const both = (en: string, es: string) => ({ en: en.trim(), ...(es.trim() ? { es: es.trim() } : {}) });

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!v.name.trim()) return setError(w.build.needName);
    if (v.aboutEs.trim() && !v.about.trim()) return setError(w.lesson.spanishFirst);
    start(async () => {
      const refused = await app.actions.words(course.id, { title: both(v.name, v.nameEs), summary: v.about.trim() ? both(v.about, v.aboutEs) : {} });
      if (refused) return setError(refused);
      app.refresh();
      onSaved();
    });
  }

  return (
    <form onSubmit={save} className="mt-2 flex flex-col gap-4">
      <Field>
        <FieldLabel>{w.create.name}</FieldLabel>
        <FieldControl value={v.name} onChange={set("name")} maxLength={L.name} lang="en" autoComplete="off" />
      </Field>
      <Field>
        <FieldLabel>
          {w.build.nameEs} <span className="font-normal text-secondary">{w.optional}</span>
        </FieldLabel>
        <FieldControl value={v.nameEs} onChange={set("nameEs")} maxLength={L.name} lang="es" autoComplete="off" />
      </Field>
      <Field>
        <FieldLabel>
          {w.build.aboutLabel} <span className="font-normal text-secondary">{w.optional}</span>
        </FieldLabel>
        <FieldControl render={<Textarea rows={2} className="field-sizing-content" />} value={v.about} onChange={set("about")} maxLength={L.about} lang="en" />
      </Field>
      <Field>
        <FieldLabel>
          {w.build.aboutEs} <span className="font-normal text-secondary">{w.optional}</span>
        </FieldLabel>
        <FieldControl render={<Textarea rows={2} className="field-sizing-content" />} value={v.aboutEs} onChange={set("aboutEs")} maxLength={L.about} lang="es" />
      </Field>
      {error && (
        <PageNote role="alert" color="error">
          {error}
        </PageNote>
      )}
      <DialogFooter>
        <DialogClose>
          <Button type="button" variant="ghost" color="neutral">
            {w.cancel}
          </Button>
        </DialogClose>
        <Button type="submit" color="primary" loading={pending}>
          {w.save}
        </Button>
      </DialogFooter>
    </form>
  );
}
