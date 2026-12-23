"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardBody,
  Checkbox,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Fieldset,
  FieldsetLegend,
  Heading,
  RadioGroup,
  RadioOption,
  Tabs,
  TabsList,
  TabsTab,
  Textarea,
} from "@wizeworks/silicaui-react";
import {
  CONTENT_BLOCK_KINDS,
  CONTENT_LIMITS,
  CONTENT_MEDIA_KINDS,
  CONTENT_OUTSIDE_AUDIENCES,
  CONTENT_STAFF_AUDIENCES,
  type ContentAudience,
  type ContentBlock,
  type ContentBlockKind,
  type ContentDraft,
  type ContentInput,
  type ContentKind,
  type ContentLanguage,
  type ContentMedia,
  type ContentMediaKind,
  type ContentWarning,
  type LocalTime,
} from "@tendline/contracts";
import { ArrowDown, ArrowUp, CircleAlert, Eye, FileText, Heading2, ImageIcon, Link as LinkIcon, List, Pilcrow, Trash2, type LucideIcon } from "@tendline/ui/icons";
import { DateField } from "@tendline/ui/date-field";
import { useWords } from "@/components/lang";
import { publishContent, reachOf, saveContent } from "./actions";
import { BoldText } from "@tendline/ui/bold-text";
import { MediaDialog } from "./media-dialog";

/** The upload an image or file block shows; the API fills in its stored facts on save. */
type Upload = Pick<ContentMedia, "id" | "name" | "bytes" | "width" | "height">;

/** A block while it is being written: a list is typed one item a line; a picture's text is its description. */
interface Draft {
  key: number;
  kind: ContentBlockKind;
  text: string;
  href: string;
  media: Upload | null;
}

let next = 1;
const blank = (kind: ContentBlockKind, media: Upload | null = null): Draft => ({ key: next++, kind, text: "", href: "", media });
const toDraft = (b: ContentBlock): Draft => ({
  key: next++,
  kind: b.kind,
  text: b.kind === "list" ? b.items.join("\n") : b.kind === "image" ? b.alt : b.text,
  href: b.kind === "link" ? b.href : "",
  media:
    b.kind === "image"
      ? { id: b.mediaId, name: "", bytes: 0, width: b.width, height: b.height }
      : b.kind === "file"
        ? { id: b.mediaId, name: b.name, bytes: b.bytes, width: null, height: null }
        : null,
});
const toBlock = (d: Draft): ContentBlock => {
  switch (d.kind) {
    case "list":
      return { kind: "list", items: d.text.split("\n").map((x) => x.trim()).filter(Boolean) };
    case "link":
      return { kind: "link", text: d.text, href: d.href.trim() };
    case "heading":
      return { kind: "heading", text: d.text };
    case "image":
      return { kind: "image", mediaId: d.media?.id ?? "", alt: d.text, width: d.media?.width ?? 0, height: d.media?.height ?? 0 };
    case "file":
      return { kind: "file", mediaId: d.media?.id ?? "", text: d.text, name: d.media?.name ?? "", bytes: d.media?.bytes ?? 0 };
    default:
      return { kind: "text", text: d.text };
  }
};

const BLOCK_ICON: Record<ContentBlockKind, LucideIcon> = { heading: Heading2, text: Pilcrow, list: List, link: LinkIcon, image: ImageIcon, file: FileText };
/** Blocks added by uploading a picture or file first. */
const isUpload = (k: ContentBlockKind): k is ContentMediaKind => (CONTENT_MEDIA_KINDS as readonly string[]).includes(k);

const STAFF_AUDIENCES = CONTENT_STAFF_AUDIENCES;
const OUTSIDE_AUDIENCES = CONTENT_OUTSIDE_AUDIENCES;

/** CONTENT-02, CONTENT-05, CONTENT-06, CONTENT-07: write an item in English and Spanish, choose who sees it, and publish. */
export function ContentEditor({ draft, regions, today, now, agency }: { draft: ContentDraft | null; regions: string[]; today: string; now: LocalTime; agency: string }) {
  const router = useRouter();
  const { t, terms, f, lang: screenLang } = useWords();
  const dateIds = useId();
  const ew = t.office.library.editor;
  const [id, setId] = useState(draft?.id ?? null);
  const [kind, setKind] = useState<ContentKind>(draft?.kind ?? "announcement");
  const [endsOn, setEndsOn] = useState(draft?.endsOn ?? "");
  const [audience, setAudience] = useState<ContentAudience[]>(draft?.audience ?? ["consultant", "bcba"]);
  const [chosenRegions, setRegions] = useState<string[]>(draft?.regions ?? []);
  const [pinned, setPinned] = useState(draft?.pinned ?? false);
  const [requireConfirm, setRequireConfirm] = useState(draft?.requireConfirm ?? false);
  const [title, setTitle] = useState({ en: draft?.title.en ?? "", es: draft?.title.es ?? "" });
  const [blocks, setBlocks] = useState<Record<ContentLanguage, Draft[]>>({
    en: draft ? draft.body.en.map(toDraft) : [blank("text")],
    es: draft?.body.es ? draft.body.es.map(toDraft) : [],
  });
  const [spanish, setSpanish] = useState(!!draft?.body.es);
  const [lang, setLang] = useState<ContentLanguage>("en");
  const [when, setWhen] = useState<"now" | "later">(draft?.status === "scheduled" ? "later" : "now");
  const [at, setAt] = useState<LocalTime>(draft?.status === "scheduled" && draft.publishAt ? draft.publishAt : { day: today, time: "08:00" });
  const [warnings, setWarnings] = useState<ContentWarning[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [reach, setReach] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const errorRef = useRef<HTMLDivElement>(null);
  // CONTENT-05: the picture or file dialog, and which of the two it adds.
  const [adding, setAdding] = useState<ContentMediaKind | null>(null);
  const [addKind, setAddKind] = useState<ContentMediaKind>("image");

  const live = draft?.status === "live";
  const staffAudience = audience.filter((a) => (STAFF_AUDIENCES as readonly string[]).includes(a));

  // "N staff will see this", as the audience changes.
  useEffect(() => {
    let stale = false;
    if (!staffAudience.length) {
      setReach(0);
      return;
    }
    const t = setTimeout(() => {
      void reachOf(staffAudience, chosenRegions).then((r) => !stale && setReach(r.staff));
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [staffAudience.join(), chosenRegions.join()]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const input = useMemo(
    (): ContentInput => ({
      kind,
      audience,
      regions: chosenRegions,
      pinned,
      requireConfirm,
      endsOn: kind === "announcement" ? endsOn || null : null,
      title: { en: title.en, es: spanish ? title.es : null },
      body: { en: blocks.en.map(toBlock), es: spanish ? blocks.es.map(toBlock) : null },
    }),
    [kind, audience, chosenRegions, pinned, requireConfirm, endsOn, title, blocks, spanish],
  );

  const toggle = <T,>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));
  const setBlock = (key: number, change: Partial<Draft>) => setBlocks((b) => ({ ...b, [lang]: b[lang].map((d) => (d.key === key ? { ...d, ...change } : d)) }));
  const move = (n: number, by: number) =>
    setBlocks((b) => {
      const list = [...b[lang]];
      const [d] = list.splice(n, 1);
      list.splice(n + by, 0, d!);
      return { ...b, [lang]: list };
    });

  function startSpanish() {
    // The Spanish version follows the English one's shape; the English words show under each field.
    setBlocks((b) => ({ ...b, es: b.en.map((d) => ({ ...blank(d.kind, d.media), href: d.href })) }));
    setSpanish(true);
    setLang("es");
  }
  function dropSpanish() {
    setSpanish(false);
    setTitle((t) => ({ ...t, es: "" }));
    setBlocks((b) => ({ ...b, es: [] }));
    setLang("en");
  }

  async function save(): Promise<string | null> {
    setError(null);
    const done = await saveContent(id, input);
    if (!done.ok) {
      setError(done.error);
      return null;
    }
    setWarnings(done.saved.warnings);
    setSavedAt(f.clock(new Date().toTimeString().slice(0, 5)));
    if (!id) {
      setId(done.saved.id);
      router.replace(`/library/${done.saved.id}/edit`);
    }
    return done.saved.id;
  }

  const onSave = () => start(async () => void (await save()));

  /** CONTENT-05: open the picture or file dialog. */
  function pick(kind: ContentMediaKind) {
    setAddKind(kind);
    setAdding(kind);
  }
  /** The new block goes at the end of the language being written; the other language gets it when Spanish starts. */
  const added = (m: ContentMedia, words: string) =>
    setBlocks((b) => ({ ...b, [lang]: [...b[lang], { ...blank(addKind, { id: m.id, name: m.name, bytes: m.bytes, width: m.width, height: m.height }), text: words }] }));
  const onPublish = () =>
    start(async () => {
      const saved = await save();
      if (!saved) return;
      const done = await publishContent(saved, when === "later" ? at : null);
      if (!done.ok) setError(done.error);
      else router.push(`/library/${saved}`);
    });

  const publishLabel = when === "later" ? ew.schedule : live ? ew.publishChanges : ew.publish;
  const status = savedAt ? ew.savedAt(savedAt) : draft ? (live ? (draft.unpublished ? ew.publishedPending : ew.published) : terms.contentStatus[draft.status]) : ew.notSavedYet;
  const englishOf = (n: number) => blocks.en[n];

  return (
    <div className="grid grid-cols-1 items-start gap-page xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
      <div className="flex min-w-0 flex-col gap-5">
        {error && (
          <div ref={errorRef} tabIndex={-1} className="outline-none">
            <Alert color="error" variant="soft" role="alert">
              <CircleAlert aria-hidden />
              <AlertContent>
                <AlertTitle>{ew.notSaved}</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </AlertContent>
            </Alert>
          </div>
        )}
        {warnings.length > 0 && (
          <Alert color="warning" variant="soft">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertTitle>{ew.mayName}</AlertTitle>
              <AlertDescription>
                {warnings.map((w) => `${w.kind === "name" ? ew.clientName : ew.clientId}: ${w.text}`).join(" · ")}. {ew.takeOut}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        <Card>
          <CardBody className="gap-5 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={lang} onValueChange={(v) => (v === "es" && !spanish ? startSpanish() : setLang(v as ContentLanguage))}>
                <TabsList aria-label={ew.language}>
                  <TabsTab value="en">{terms.language.en}</TabsTab>
                  <TabsTab value="es" className="gap-1.5">
                    {terms.language.es}
                    {!spanish && (
                      <Badge size="sm" variant="soft" color="warning">
                        {ew.notWritten}
                      </Badge>
                    )}
                  </TabsTab>
                </TabsList>
              </Tabs>
              <span className="text-sm text-secondary" aria-live="polite">
                {status}
              </span>
            </div>

            <Field>
              <FieldLabel>{lang === "es" ? ew.titleEs : ew.title}</FieldLabel>
              <FieldControl
                value={title[lang]}
                maxLength={CONTENT_LIMITS.title}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle((t) => ({ ...t, [lang]: e.target.value }))}
                className="text-lg font-semibold"
                lang={lang}
              />
              {lang === "es" && title.en && <FieldDescription>{ew.english(title.en)}</FieldDescription>}
            </Field>

            <ol className="flex flex-col gap-3" aria-label={lang === "es" ? ew.spanishText : ew.text}>
              {blocks[lang].map((d, n) => {
                const Icon = BLOCK_ICON[d.kind];
                const en = lang === "es" ? englishOf(n) : undefined;
                const label = `${terms.contentBlock[d.kind]} ${n + 1}`;
                return (
                  <li key={d.key}>
                    <Card><CardBody className="gap-0 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-secondary">
                        <Icon aria-hidden className="size-4" />
                        {terms.contentBlock[d.kind]}
                      </span>
                      <span className="flex gap-1">
                        <Button size="sm" variant="ghost" className="btn-square max-sm:size-11" aria-label={ew.moveUp(label)} disabled={n === 0} onClick={() => move(n, -1)}>
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button size="sm" variant="ghost" className="btn-square max-sm:size-11" aria-label={ew.moveDown(label)} disabled={n === blocks[lang].length - 1} onClick={() => move(n, 1)}>
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="btn-square max-sm:size-11"
                          aria-label={ew.remove(label)}
                          disabled={blocks[lang].length === 1}
                          onClick={() => setBlocks((b) => ({ ...b, [lang]: b[lang].filter((x) => x.key !== d.key) }))}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </span>
                    </div>
                    {d.kind === "heading" && (
                      <Field>
                        <FieldLabel className="sr-only">{label}</FieldLabel>
                        <FieldControl lang={lang} value={d.text} maxLength={CONTENT_LIMITS.title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { text: e.target.value })} className="font-semibold" />
                        {en && <FieldDescription>{ew.english(en.text)}</FieldDescription>}
                      </Field>
                    )}
                    {d.kind === "text" && (
                      // CONTENT-05: bold shows as bold while writing; the words are stored with ** as before.
                      <div className="field">
                        <span id={`block-${d.key}-label`} className="sr-only">{label}</span>
                        <BoldText
                          value={d.text}
                          onChange={(text) => setBlock(d.key, { text })}
                          maxLength={CONTENT_LIMITS.text}
                          lang={lang}
                          labelId={`block-${d.key}-label`}
                          describedBy={`block-${d.key}-hint`}
                          boldLabel={ew.boldIn(label)}
                          boldTitle={ew.boldButton}
                        />
                        <p id={`block-${d.key}-hint`} className="field-description">
                          {ew.bold}
                          {en && ` ${ew.english(en.text.replaceAll("**", "").replaceAll("\n", " · "))}`}
                        </p>
                      </div>
                    )}
                    {d.kind === "list" && (
                      <Field>
                        <FieldLabel className="sr-only">{label}</FieldLabel>
                        {/* Grows with the list, from two lines. */}
                        <FieldControl
                          lang={lang}
                          render={<Textarea rows={2} className="field-sizing-content" />}
                          value={d.text}
                          maxLength={CONTENT_LIMITS.text}
                          onChange={(e) => setBlock(d.key, { text: e.currentTarget.value })}
                        />
                        <FieldDescription>
                          {ew.oneLine}
                          {en && ` ${ew.english(en.text.replaceAll("\n", " · "))}`}
                        </FieldDescription>
                      </Field>
                    )}
                    {d.kind === "image" && d.media && id && (
                      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                        <img src={`/library/${id}/media/${d.media.id}`} alt="" className="h-auto w-full rounded-box bg-base-200" />
                        <Field>
                          <FieldLabel required>{ew.alt}</FieldLabel>
                          <FieldControl lang={lang} value={d.text} maxLength={CONTENT_LIMITS.alt} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { text: e.target.value })} />
                          <FieldDescription>
                            {ew.altHint}
                            {en && en.text && ` ${ew.english(en.text)}`}
                          </FieldDescription>
                        </Field>
                      </div>
                    )}
                    {d.kind === "file" && d.media && (
                      <Field>
                        <FieldLabel required>{ew.fileWords}</FieldLabel>
                        <FieldControl lang={lang} value={d.text} maxLength={200} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { text: e.target.value })} />
                        <FieldDescription>
                          {d.media.name || null}
                          {en && en.text && ` ${ew.english(en.text)}`}
                        </FieldDescription>
                      </Field>
                    )}
                    {d.kind === "link" && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field>
                          <FieldLabel>{ew.linkText}</FieldLabel>
                          <FieldControl lang={lang} value={d.text} maxLength={200} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { text: e.target.value })} />
                          {en && <FieldDescription>{ew.english(en.text)}</FieldDescription>}
                        </Field>
                        <Field>
                          <FieldLabel>{ew.address}</FieldLabel>
                          <FieldControl type="url" inputMode="url" value={d.href} maxLength={500} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { href: e.target.value })} />
                          <FieldDescription>{ew.addressHint}</FieldDescription>
                        </Field>
                      </div>
                    )}
                    </CardBody></Card>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={ew.addBlock}>
              <span className="text-sm text-secondary">{ew.add}</span>
              {CONTENT_BLOCK_KINDS.map((k) => {
                const Icon = BLOCK_ICON[k];
                const full = blocks[lang].length >= CONTENT_LIMITS.blocks;
                return (
                  <Button
                    key={k}
                    size="sm"
                    className="max-sm:min-h-11"
                    disabled={full || (isUpload(k) && pending)}
                    onClick={() => (isUpload(k) ? pick(k) : setBlocks((b) => ({ ...b, [lang]: [...b[lang], blank(k)] })))}
                  >
                    <Icon aria-hidden />
                    {terms.contentBlock[k]}
                  </Button>
                );
              })}
              <MediaDialog
                kind={addKind}
                lang={lang}
                open={adding !== null}
                onOpenChange={(o) => !o && setAdding(null)}
                itemId={async () => id ?? (await save())}
                onAdded={added}
              />
              {lang === "es" && spanish && (
                <Button size="sm" className="ms-auto max-sm:min-h-11" onClick={dropSpanish}>
                  {ew.removeSpanish}
                </Button>
              )}
            </div>

            <p className="text-sm text-secondary">
              {ew.noClients} {!id && ew.saveFirst}
            </p>
          </CardBody>
        </Card>

        {draft && draft.versions.length > 0 && (
          <Card>
            <CardBody className="gap-3">
              <Heading level={2} size={5}>{ew.versions}</Heading>
              <ul className="flex flex-col gap-1.5 text-sm">
                {draft.versions.map((v) => (
                  <li key={v.version} className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">{ew.version(v.version)}</span>
                    <span className="text-secondary">
                      {f.dateShort(v.at.day)}, {f.clock(v.at.time)}
                      {v.by ? ` · ${v.by}` : ""}
                    </span>
                    {v.version === draft.liveVersion && (
                      <Badge size="sm" variant="soft" color="success">
                        {ew.whatPeopleSee}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        )}
      </div>

      {/* Tablets put the settings side by side under the text; wide screens give them a column. */}
      <div className="grid grid-cols-1 items-start gap-page md:grid-cols-2 xl:grid-cols-1">
        <Card>
          <CardBody className="gap-5">
            {/* Each side panel starts with the same heading as every panel; the group keeps its own name for screen readers. */}
            <Heading level={2} size={5}>{ew.kind}</Heading>
            <Fieldset>
              <FieldsetLegend className="sr-only">{ew.kind}</FieldsetLegend>
              <RadioGroup value={kind} onValueChange={(v) => setKind(v as ContentKind)} color="primary">
                <RadioOption value="announcement">{ew.announcement}</RadioOption>
                <RadioOption value="article">{ew.article}</RadioOption>
              </RadioGroup>
            </Fieldset>
            {kind === "announcement" && (
              <Field>
                <FieldLabel id={`${dateIds}-last`}>{ew.lastDay}</FieldLabel>
                <DateField mode="pick" lang={screenLang} labelledBy={`${dateIds}-last`} describedBy={`${dateIds}-last-hint`} min={today} value={endsOn} onValueChange={setEndsOn} placeholder={t.shared.form.pickDate} />
                <FieldDescription id={`${dateIds}-last-hint`}>{ew.lastDayHint}</FieldDescription>
              </Field>
            )}
            <div className="flex flex-col gap-2">
              <Checkbox color="primary" checked={requireConfirm} onChange={(e) => setRequireConfirm(e.target.checked)} disabled={audience.includes("public")}>
                {ew.askConfirm}
              </Checkbox>
              <Checkbox color="primary" checked={pinned} onChange={(e) => setPinned(e.target.checked)}>
                {ew.pin}
              </Checkbox>
              {audience.includes("public") && <p className="text-sm text-secondary">{ew.noPublicConfirm}</p>}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="gap-5">
            <Heading level={2} size={5}>{t.office.library.whoSees}</Heading>
            <Fieldset>
              <FieldsetLegend>{ew.staffWho}</FieldsetLegend>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {STAFF_AUDIENCES.map((a) => (
                  <Checkbox key={a} color="primary" checked={audience.includes(a)} onChange={(e) => setAudience((l) => toggle(l, a, e.target.checked))}>
                    {terms.contentAudience[a]}
                  </Checkbox>
                ))}
              </div>
            </Fieldset>
            <Fieldset>
              <FieldsetLegend>{ew.outside}</FieldsetLegend>
              <div className="flex flex-col gap-2">
                {OUTSIDE_AUDIENCES.map((a) => (
                  <Checkbox
                    key={a}
                    color="primary"
                    checked={audience.includes(a)}
                    onChange={(e) => {
                      setAudience((l) => toggle(l, a, e.target.checked));
                      if (a === "public" && e.target.checked) setRequireConfirm(false);
                    }}
                  >
                    {a === "public" ? ew.publicSite : ew.inPortal(terms.contentAudience[a])}
                  </Checkbox>
                ))}
              </div>
            </Fieldset>
            {regions.length > 1 && staffAudience.length > 0 && (
              <Fieldset>
                <FieldsetLegend>{ew.onlyIn}</FieldsetLegend>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {regions.map((r) => (
                    <Checkbox key={r} color="primary" checked={chosenRegions.includes(r)} onChange={(e) => setRegions((l) => toggle(l, r, e.target.checked))}>
                      {r}
                    </Checkbox>
                  ))}
                </div>
                <p className="text-sm text-secondary">{ew.noneTicked}</p>
              </Fieldset>
            )}
            <p className="text-sm font-semibold" aria-live="polite">
              {staffAudience.length ? (reach === null ? ew.counting : ew.reach(reach)) : ew.noStaff}
            </p>
          </CardBody>
        </Card>

        <Card className="md:col-span-2 xl:col-span-1">
          <CardBody className="gap-4">
            <div className="flex items-center justify-between gap-2">
              <Heading level={2} size={5}>{ew.publish}</Heading>
              {id && (
                <Link href={`/library/${id}`} className="btn btn-sm">
                  <Eye aria-hidden />
                  {ew.preview}
                </Link>
              )}
            </div>
            <Fieldset>
              <FieldsetLegend className="sr-only">{ew.publish}</FieldsetLegend>
              <RadioGroup value={when} onValueChange={(v) => setWhen(v as "now" | "later")} color="primary">
                <RadioOption value="now">{live ? ew.replaceNow : ew.now}</RadioOption>
                <RadioOption value="later">{ew.later}</RadioOption>
              </RadioGroup>
            </Fieldset>
            {when === "later" && (
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel id={`${dateIds}-at`}>{ew.day}</FieldLabel>
                  <DateField mode="pick" lang={screenLang} labelledBy={`${dateIds}-at`} min={today} value={at.day} onValueChange={(day) => setAt((x) => ({ ...x, day }))} placeholder={t.shared.form.pickDate} />
                </Field>
                <Field>
                  <FieldLabel>{ew.time}</FieldLabel>
                  <FieldControl type="time" value={at.time} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAt((x) => ({ ...x, time: e.target.value }))} />
                  <FieldDescription>{ew.yourTime(f.clock(now.time))}</FieldDescription>
                </Field>
              </div>
            )}
            {!spanish && audience.some((a) => (OUTSIDE_AUDIENCES as readonly string[]).includes(a)) && (
              <Alert color="warning" variant="soft">
                <AlertDescription>{ew.spanishNote}</AlertDescription>
              </Alert>
            )}
            {/* Publish and Save side by side, the same width. */}
            <div className="grid grid-cols-2 gap-2">
              <Button color="primary" disabled={pending} onClick={onPublish}>
                {pending ? ew.saving : publishLabel}
              </Button>
              <Button disabled={pending} onClick={onSave}>
                {ew.saveDraft}
              </Button>
            </div>
            {/* CONTENT-07: who is told when it goes live. Texts wait for a text-message provider. */}
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">{ew.notify}</span>
              {staffAudience.length > 0 && <p className="text-secondary">{ew.notifyStaff(requireConfirm)}</p>}
              {audience.some((a) => a === "family" || a === "facility") && <p className="text-secondary">{ew.notifyPortal(agency)}</p>}
              {!staffAudience.length && !audience.some((a) => a === "family" || a === "facility") && <p className="text-secondary">{ew.notifyNone}</p>}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
