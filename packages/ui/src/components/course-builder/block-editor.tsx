"use client";

import { useState } from "react";
import { Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Heading, Textarea } from "@wizeworks/silicaui-react";
import { CONTENT_LIMITS, LESSON_BLOCK_KINDS, type CaptionLanguage, type ContentMedia, type LessonBlockKind } from "@tendline/contracts";
import { courseBuilderWords, type Lang } from "@tendline/i18n";
import { ArrowDown, ArrowUp, Heading2, ImageIcon, Link as LinkIcon, List, Pilcrow, Trash2, type LucideIcon } from "../../icons";
import { BoldText } from "../bold-text/bold-text";
import { FieldMessage } from "../field-message/field-message";
import { blankBlock, maxOf, moved, type BlockDraft, type LessonForm, type Problems } from "./draft";
import { PictureDialog } from "./picture-dialog";

const ICON: Record<LessonBlockKind, LucideIcon> = { heading: Heading2, text: Pilcrow, list: List, image: ImageIcon, link: LinkIcon };

interface BlockProps {
  block: BlockDraft;
  /** "Text 2", for screen readers. */
  label: string;
  /** The English block at the same place, shown under the Spanish field. */
  english: BlockDraft | undefined;
  lang: Lang;
  writing: CaptionLanguage;
  problem: string | undefined;
  /** Where the course's pictures are sent from. */
  picture: (fileId: string) => string;
  change: (next: Partial<BlockDraft>) => void;
}

/** The fields of one piece of a written page. */
function BlockFields({ block, label, english, lang, writing, problem, picture, change }: BlockProps) {
  const t = courseBuilderWords(lang).lesson;
  const wrong = { "aria-invalid": Boolean(problem), ...(problem ? { "data-problem": "" } : {}) };
  const status = problem ? { status: "error" as const } : {};
  const max = maxOf(block.kind);
  const hint = english?.text ? t.inEnglish(english.text.replaceAll("**", "").replaceAll("\n", " · ")) : null;
  const said = <FieldMessage>{problem}</FieldMessage>;

  if (block.kind === "text") {
    const id = `block-${block.key}`;
    return (
      <div className="field">
        <span id={`${id}-label`} className="sr-only">{label}</span>
        <div {...(problem ? { "data-problem": "" } : {})}>
          <BoldText
            value={block.text}
            onChange={(text) => change({ text })}
            maxLength={max}
            lang={writing}
            labelId={`${id}-label`}
            {...(hint || problem ? { describedBy: `${id}-hint` } : {})}
            boldLabel={t.boldIn(label)}
            boldTitle={t.bold}
          />
        </div>
        <span id={`${id}-hint`} className="flex flex-col gap-1">
          {hint && <span className="field-description">{hint}</span>}
          {problem && <FieldStatus status="error" attached={false}>{problem}</FieldStatus>}
        </span>
      </div>
    );
  }
  if (block.kind === "link") {
    return (
      <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2">
        <Field {...status}>
          <FieldLabel>{t.linkWords}</FieldLabel>
          <FieldControl render={<input className="input" />} lang={writing} value={block.text} maxLength={max} onChange={(e: React.ChangeEvent<HTMLInputElement>) => change({ text: e.target.value })} {...wrong} />
          {hint && <FieldDescription>{hint}</FieldDescription>}
          {said}
        </Field>
        <Field>
          <FieldLabel>{t.linkTo}</FieldLabel>
          <FieldControl render={<input className="input" />} type="url" inputMode="url" value={block.href} maxLength={500} onChange={(e: React.ChangeEvent<HTMLInputElement>) => change({ href: e.target.value })} />
          <FieldDescription>{t.linkHint}</FieldDescription>
        </Field>
      </div>
    );
  }
  if (block.kind === "image") {
    return (
      <div className="grid grid-cols-1 items-start gap-3 @lg:grid-cols-[12.5rem_minmax(0,1fr)]">
        {block.picture && <img src={picture(block.picture.id)} alt="" width={block.picture.width} height={block.picture.height} className="h-auto w-full rounded-box bg-base-200" />}
        <Field {...status}>
          <FieldLabel>{t.pictureShows}</FieldLabel>
          <FieldControl render={<input className="input" />} lang={writing} value={block.text} maxLength={max} onChange={(e: React.ChangeEvent<HTMLInputElement>) => change({ text: e.target.value })} {...wrong} />
          <FieldDescription>{[t.pictureHint, hint].filter(Boolean).join(" ")}</FieldDescription>
          {said}
        </Field>
      </div>
    );
  }
  const list = block.kind === "list";
  return (
    <Field {...status}>
      <FieldLabel className="sr-only">{label}</FieldLabel>
      <FieldControl
        lang={writing}
        render={list ? <Textarea rows={2} className="field-sizing-content" /> : <input className="input font-semibold" />}
        value={block.text}
        maxLength={max}
        onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({ text: e.target.value })}
        {...wrong}
      />
      {(list || hint) && <FieldDescription>{[list ? t.oneLine : null, hint].filter(Boolean).join(" ")}</FieldDescription>}
      {said}
    </Field>
  );
}

/** Up, down and remove, on a block and on a question. */
export function MoveButtons({ lang, label, first, last, canRemove = true, onMove, onRemove }: { lang: Lang; label: string; first: boolean; last: boolean; canRemove?: boolean; onMove: (by: 1 | -1) => void; onRemove: () => void }) {
  const t = courseBuilderWords(lang).lesson;
  const look = { size: "sm", variant: "ghost", shape: "square", type: "button", className: "max-sm:size-11" } as const;
  return (
    <span className="flex shrink-0 gap-1">
      <Button {...look} aria-label={t.moveUp(label)} disabled={first} onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden />
      </Button>
      <Button {...look} aria-label={t.moveDown(label)} disabled={last} onClick={() => onMove(1)}>
        <ArrowDown aria-hidden />
      </Button>
      <Button {...look} aria-label={t.remove(label)} disabled={!canRemove} onClick={onRemove}>
        <Trash2 aria-hidden />
      </Button>
    </span>
  );
}

/** LMS-05: a written page's words and pictures in one language, as separate pieces to add, move and remove (OTrnWrite). */
export function BlockEditor({
  form,
  setForm,
  writing,
  lang,
  problems,
  picture,
  uploadTo,
}: {
  form: LessonForm;
  setForm: (change: (form: LessonForm) => LessonForm) => void;
  writing: CaptionLanguage;
  lang: Lang;
  problems: Problems;
  picture: (fileId: string) => string;
  /** Where a new picture is sent. */
  uploadTo: string;
}) {
  const t = courseBuilderWords(lang).lesson;
  const [adding, setAdding] = useState(false);
  const blocks = form.blocks[writing];
  const update = (fn: (blocks: BlockDraft[]) => BlockDraft[]) => setForm((f) => ({ ...f, blocks: { ...f.blocks, [writing]: fn(f.blocks[writing]) } }));
  const add = (kind: LessonBlockKind, more: Partial<BlockDraft> = {}) =>
    setForm((f) => ({ ...f, nextKey: f.nextKey + 1, blocks: { ...f.blocks, [writing]: [...f.blocks[writing], { ...blankBlock(kind, f.nextKey), ...more }] } }));
  const added = (m: ContentMedia, words: string) => add("image", { text: words, picture: { id: m.id, width: m.width ?? 0, height: m.height ?? 0 } });

  return (
    <div className="flex flex-col gap-3">
      <Heading level={3} size={6} id="page-words">{t.words}</Heading>
      <ol className="flex flex-col gap-3" aria-labelledby="page-words">
        {blocks.map((b, n) => {
          const Icon = ICON[b.kind];
          const label = `${t.block[b.kind]} ${n + 1}`;
          return (
            <li key={b.key}>
              <Card>
                <CardBody className="@container gap-2 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-secondary">
                      <Icon aria-hidden className="size-4" />
                      {t.block[b.kind]}
                    </span>
                    <MoveButtons
                      lang={lang}
                      label={label}
                      first={n === 0}
                      last={n === blocks.length - 1}
                      onMove={(by) => update((list) => moved(list, list.findIndex((x) => x.key === b.key), by))}
                      onRemove={() => update((list) => list.filter((x) => x.key !== b.key))}
                    />
                  </div>
                  <BlockFields
                    block={b}
                    label={label}
                    english={writing === "es" ? form.blocks.en[n] : undefined}
                    lang={lang}
                    writing={writing}
                    problem={problems[`block.${b.key}`]?.text}
                    picture={picture}
                    change={(next) => update((list) => list.map((x) => (x.key === b.key ? { ...x, ...next } : x)))}
                  />
                </CardBody>
              </Card>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.add}>
        <span className="text-sm text-secondary">{t.add}</span>
        {LESSON_BLOCK_KINDS.map((k) => {
          const Icon = ICON[k];
          return (
            <Button key={k} type="button" size="sm" className="max-sm:min-h-11" disabled={blocks.length >= CONTENT_LIMITS.blocks} onClick={() => (k === "image" ? setAdding(true) : add(k))}>
              <Icon aria-hidden />
              {t.block[k]}
            </Button>
          );
        })}
      </div>
      <PictureDialog lang={lang} writing={writing} open={adding} onOpenChange={setAdding} uploadTo={uploadTo} onAdded={added} />
    </div>
  );
}
