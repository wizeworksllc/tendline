"use client";

import { useId, useState, useTransition } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Fieldset,
  FieldsetLegend,
  Label,
  NativeSelect,
  RadioGroup,
  RadioOption,
  Textarea,
} from "@wizeworks/silicaui-react";
import { COURSE_LIMITS as L } from "@tendline/contracts";
import { courseBuilderWords } from "@tendline/i18n";
import { Plus } from "../../icons";
import { editHref, type BuilderApp } from "./app";

/** LMS-05: a new course, empty or a copy of another one (OTrnNew). It opens on its builder. */
export function NewCourse({ app, courses, text }: { app: BuilderApp; /** The courses that can be copied. */ courses: { id: string; title: string }[]; text: string }) {
  const w = courseBuilderWords(app.lang);
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={setOpen}>
      <DialogTrigger>
        <Button color="primary">
          <Plus aria-hidden />
          {w.list.newCourse}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.create.title}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{text}</DialogDescription>
        {open && <NewCourseForm app={app} courses={courses} />}
      </DialogContent>
    </Dialog>
  );
}

function NewCourseForm({ app, courses }: { app: BuilderApp; courses: { id: string; title: string }[] }) {
  const w = courseBuilderWords(app.lang);
  const t = w.create;
  const selectId = useId();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [from, setFrom] = useState<"empty" | "copy">("empty");
  const [copyOf, setCopyOf] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError(w.build.needName);
    if (from === "copy" && !copyOf) return setError(t.chooseFirst);
    setError(null);
    start(async () => {
      const made = await app.actions.create({ title: name.trim(), about: about.trim() || null, copyOf: from === "copy" ? copyOf : null });
      if (made.ok) app.go(editHref(made.value.id));
      else setError(made.error);
    });
  }

  return (
    <form onSubmit={create} className="mt-4 flex flex-col gap-4">
      <Field>
        <FieldLabel>{t.name}</FieldLabel>
        <FieldControl value={name} onChange={(e) => setName(e.target.value)} maxLength={L.name} autoComplete="off" />
      </Field>
      <Field>
        <FieldLabel>
          {t.about} <span className="font-normal text-secondary">{w.optional}</span>
        </FieldLabel>
        <FieldControl render={<Textarea rows={2} className="field-sizing-content" />} value={about} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setAbout(e.target.value)} maxLength={L.about} />
        <FieldDescription>{t.aboutHint}</FieldDescription>
      </Field>
      {courses.length > 0 && (
        <Fieldset>
          <FieldsetLegend>{t.startWith}</FieldsetLegend>
          <RadioGroup className="mt-2" value={from} onValueChange={(v) => setFrom(v === "copy" ? "copy" : "empty")} color="primary">
            <RadioOption value="empty">{t.empty}</RadioOption>
            <RadioOption value="copy">{t.copy}</RadioOption>
          </RadioGroup>
        </Fieldset>
      )}
      {from === "copy" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={selectId}>{t.which}</Label>
          <NativeSelect id={selectId} value={copyOf} onChange={(e) => setCopyOf(e.target.value)} aria-describedby={`${selectId}-hint`}>
            <option value="" disabled>{t.choose}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </NativeSelect>
          <p id={`${selectId}-hint`} className="field-description">{t.copyText}</p>
        </div>
      )}
      {error && (
        <Alert role="alert" color="error" variant="soft">
          {error}
        </Alert>
      )}
      <DialogFooter>
        <DialogClose>
          <Button type="button" variant="ghost" color="neutral">
            {w.cancel}
          </Button>
        </DialogClose>
        <Button type="submit" color="primary" loading={pending}>
          {t.submit}
        </Button>
      </DialogFooter>
    </form>
  );
}
