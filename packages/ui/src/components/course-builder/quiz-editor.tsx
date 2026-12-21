"use client";

import { Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, Heading, Radio, Textarea } from "@wizeworks/silicaui-react";
import { COURSE_LIMITS as L, type CaptionLanguage } from "@tendline/contracts";
import { courseBuilderWords, type Lang } from "@tendline/i18n";
import { Plus, X } from "../../icons";
import { FieldMessage } from "../field-message/field-message";
import { MoveButtons } from "./block-editor";
import { moved, withQuestion, type ChoiceDraft, type LessonForm, type Problems, type QuestionDraft } from "./draft";

interface Props {
  form: LessonForm;
  setForm: (change: (form: LessonForm) => LessonForm) => void;
  writing: CaptionLanguage;
  lang: Lang;
  problems: Problems;
}

/** One line of words that grows, so a long answer is never cut off. */
const GROWS = "field-sizing-content min-h-10 resize-none py-2 max-sm:min-h-11";
const oneLine = (words: string) => words.replace(/\s*\n\s*/g, " ");

/** One choice: which one is right, and its words. Spanish only takes the words. */
function Choice({ choice, n, of, question, writing, lang, problem, canRemove, change, mark, remove }: { choice: ChoiceDraft; n: number; of: number; question: QuestionDraft; writing: CaptionLanguage; lang: Lang; problem: string | undefined; canRemove: boolean; change: (words: string) => void; mark: () => void; remove: () => void }) {
  const t = courseBuilderWords(lang).lesson;
  const right = question.right === choice.key;
  const label = t.choice(n, of);
  return (
    <li className="flex items-start gap-2.5">
      <Radio name={`right-${question.key}`} checked={right} onChange={mark} color="primary" className="mt-2" aria-label={t.markRight(n)} disabled={writing === "es"} />
      <Field className="min-w-0 flex-1" {...(problem ? { status: "error" as const } : {})}>
        <FieldLabel className="sr-only">{label}</FieldLabel>
        <FieldControl
          render={<Textarea rows={1} className={GROWS} {...(right ? { color: "primary" as const } : {})} />}
          lang={writing}
          value={choice[writing]}
          maxLength={L.choice}
          aria-invalid={Boolean(problem)}
          {...(problem ? { "data-problem": "" } : {})}
          onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(oneLine(e.target.value))}
        />
        {writing === "es" && choice.en && <FieldDescription>{t.inEnglish(choice.en)}</FieldDescription>}
        <FieldMessage>{problem}</FieldMessage>
        {/* A narrow column: the words go under the box; a wide one keeps them beside it. */}
        {right && <span className="text-sm font-semibold text-success @md:hidden">{t.right}</span>}
      </Field>
      <span className="hidden w-32 shrink-0 self-start py-3 text-sm font-semibold text-success @md:block">{right ? t.right : null}</span>
      {writing === "en" && (
        <Button type="button" size="sm" variant="ghost" shape="square" className="mt-1.5 max-sm:mt-0 max-sm:size-11" aria-label={t.remove(label)} disabled={!canRemove} onClick={remove}>
          <X aria-hidden />
        </Button>
      )}
    </li>
  );
}

function Question({ q, n, last, form, setForm, writing, lang, problems }: Props & { q: QuestionDraft; n: number; last: boolean }) {
  const t = courseBuilderWords(lang).lesson;
  const change = (fn: (q: QuestionDraft) => QuestionDraft) => setForm((f) => ({ ...f, questions: f.questions.map((x) => (x.key === q.key ? fn(x) : x)) }));
  const setChoice = (key: number, words: string) => change((x) => ({ ...x, choices: x.choices.map((c) => (c.key === key ? { ...c, [writing]: words } : c)) }));
  const drop = (key: number) =>
    change((x) => {
      const choices = x.choices.filter((c) => c.key !== key);
      return { ...x, choices, right: x.right === key ? choices[0]!.key : x.right };
    });
  const addChoice = () => {
    const key = form.nextKey;
    setForm((f) => ({ ...f, nextKey: key + 1, questions: f.questions.map((x) => (x.key === q.key ? { ...x, choices: [...x.choices, { key, en: "", es: "" }] } : x)) }));
  };
  const problem = problems[`question.${q.key}`]?.text;
  const heading = `question-${q.key}`;
  return (
    <Card>
      <CardBody className="@container gap-3 p-4" role="group" aria-labelledby={heading}>
        <div className="flex min-h-8 items-center justify-between gap-2">
          <h3 id={heading} className="text-base font-semibold">{t.question(n)}</h3>
          {writing === "en" && (
            <MoveButtons
              lang={lang}
              label={t.question(n)}
              first={n === 1}
              last={last}
              onMove={(by) => setForm((f) => ({ ...f, questions: moved(f.questions, f.questions.findIndex((x) => x.key === q.key), by) }))}
              onRemove={() => setForm((f) => ({ ...f, questions: f.questions.filter((x) => x.key !== q.key) }))}
            />
          )}
        </div>
        <Field {...(problem ? { status: "error" as const } : {})}>
          <FieldLabel className="sr-only">{t.question(n)}</FieldLabel>
          <FieldControl
            render={<Textarea rows={1} className={GROWS} />}
            lang={writing}
            value={q[writing]}
            maxLength={L.question}
            aria-invalid={Boolean(problem)}
            {...(problem ? { "data-problem": "" } : {})}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change((x) => ({ ...x, [writing]: oneLine(e.target.value) }))}
          />
          {writing === "es" && q.en && <FieldDescription>{t.inEnglish(q.en)}</FieldDescription>}
          <FieldMessage>{problem}</FieldMessage>
        </Field>
          <ol className="flex flex-col gap-2">
            {q.choices.map((c, i) => (
              <Choice
                key={c.key}
                choice={c}
                n={i + 1}
                of={n}
                question={q}
                writing={writing}
                lang={lang}
                problem={problems[`choice.${c.key}`]?.text}
                canRemove={q.choices.length > L.minChoices}
                change={(words) => setChoice(c.key, words)}
                mark={() => change((x) => ({ ...x, right: c.key }))}
                remove={() => drop(c.key)}
              />
            ))}
          </ol>
        {writing === "en" && q.choices.length < L.maxChoices && (
          <Button type="button" size="sm" className="self-start max-sm:min-h-11" onClick={addChoice}>
            {t.addChoice}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

/**
 * LMS-05: the questions after a lesson. English adds, removes and orders them and marks
 * the right answer; Spanish writes the same ones, with the English under each box.
 */
export function QuizEditor({ whileUploading, ...p }: Props & { whileUploading: boolean }) {
  const t = courseBuilderWords(p.lang).lesson;
  const { questions } = p.form;
  if (p.writing === "es" && !questions.length) return null;
  return (
    <Card>
      <CardBody className="gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5}>{t.questions}</Heading>
          <p className="text-sm text-secondary">{whileUploading && !questions.length ? t.questionsWhile : t.questionsText}</p>
        </div>
        {questions.map((q, i) => (
          <Question key={q.key} {...p} q={q} n={i + 1} last={i === questions.length - 1} />
        ))}
        {p.writing === "en" && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button type="button" className="max-sm:min-h-11" disabled={questions.length >= L.questions} onClick={() => p.setForm(withQuestion)}>
              <Plus aria-hidden />
              {t.addQuestion}
            </Button>
            <span className="text-sm text-secondary">{t.upTo(L.questions)}</span>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
