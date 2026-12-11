"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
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
  CONTENT_AUDIENCES,
  CONTENT_BLOCK_KINDS,
  CONTENT_LIMITS,
  type ContentAudience,
  type ContentBlock,
  type ContentBlockKind,
  type ContentDraft,
  type ContentInput,
  type ContentKind,
  type ContentLanguage,
  type ContentWarning,
  type LocalTime,
} from "@tendline/contracts";
import { ArrowDown, ArrowUp, CircleAlert, Eye, Heading2, Link as LinkIcon, List, Pilcrow, Trash2, type LucideIcon } from "@tendline/ui/icons";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";
import { publishContent, reachOf, saveContent } from "./actions";

/** A block while it is being written: a list is typed one item a line. */
interface Draft {
  key: number;
  kind: ContentBlockKind;
  text: string;
  href: string;
}

let next = 1;
const blank = (kind: ContentBlockKind): Draft => ({ key: next++, kind, text: "", href: "" });
const toDraft = (b: ContentBlock): Draft => ({
  key: next++,
  kind: b.kind,
  text: b.kind === "list" ? b.items.join("\n") : b.text,
  href: b.kind === "link" ? b.href : "",
});
const toBlock = (d: Draft): ContentBlock => {
  switch (d.kind) {
    case "list":
      return { kind: "list", items: d.text.split("\n").map((x) => x.trim()).filter(Boolean) };
    case "link":
      return { kind: "link", text: d.text, href: d.href.trim() };
    case "heading":
      return { kind: "heading", text: d.text };
    default:
      return { kind: "text", text: d.text };
  }
};

const BLOCK_ICON: Record<ContentBlockKind, LucideIcon> = { heading: Heading2, text: Pilcrow, list: List, link: LinkIcon };
const STAFF_AUDIENCES = CONTENT_AUDIENCES.filter((a) => a !== "family" && a !== "facility" && a !== "public");
const OUTSIDE_AUDIENCES = CONTENT_AUDIENCES.filter((a) => a === "family" || a === "facility" || a === "public");

/** CONTENT-02, CONTENT-05, CONTENT-06, CONTENT-07: write an item in English and Spanish, choose who sees it, and publish. */
export function ContentEditor({ draft, regions, today, now }: { draft: ContentDraft | null; regions: string[]; today: string; now: LocalTime }) {
  const router = useRouter();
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
    setBlocks((b) => ({ ...b, es: b.en.map((d) => ({ ...blank(d.kind), href: d.href })) }));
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
    setSavedAt(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    if (!id) {
      setId(done.saved.id);
      router.replace(`/library/${done.saved.id}/edit`);
    }
    return done.saved.id;
  }

  const onSave = () => start(async () => void (await save()));
  const onPublish = () =>
    start(async () => {
      const saved = await save();
      if (!saved) return;
      const done = await publishContent(saved, when === "later" ? at : null);
      if (!done.ok) setError(done.error);
      else router.push(`/library/${saved}`);
    });

  const publishLabel = when === "later" ? "Schedule" : live ? "Publish changes" : "Publish";
  const status = savedAt ? `Saved at ${savedAt}` : draft ? (live ? (draft.unpublished ? "Published, with changes not published yet" : "Published") : words.contentStatus[draft.status]) : "Not saved yet";
  const englishOf = (n: number) => blocks.en[n];

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
      <div className="flex min-w-0 flex-col gap-5">
        {error && (
          <div ref={errorRef} tabIndex={-1} className="outline-none">
            <Alert color="error" variant="soft" role="alert">
              <CircleAlert aria-hidden />
              <AlertContent>
                <AlertTitle>Not saved</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </AlertContent>
            </Alert>
          </div>
        )}
        {warnings.length > 0 && (
          <Alert color="warning" variant="soft">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertTitle>This may name a client</AlertTitle>
              <AlertDescription>
                {warnings.map((w) => `${w.kind === "name" ? "A client's name" : "A client ID"}: ${w.text}`).join(" · ")}. Take it out if it is about one client: that belongs in their plan or documents.
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        <Card>
          <CardBody className="gap-5 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={lang} onValueChange={(v) => (v === "es" && !spanish ? startSpanish() : setLang(v as ContentLanguage))}>
                <TabsList aria-label="Language">
                  <TabsTab value="en">English</TabsTab>
                  <TabsTab value="es" className="gap-1.5">
                    Español
                    {!spanish && (
                      <Badge size="sm" variant="soft" color="warning">
                        Not written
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
              <FieldLabel>{lang === "es" ? "Title in Spanish" : "Title"}</FieldLabel>
              <FieldControl
                value={title[lang]}
                maxLength={CONTENT_LIMITS.title}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle((t) => ({ ...t, [lang]: e.target.value }))}
                className="text-lg font-semibold"
                lang={lang}
              />
              {lang === "es" && title.en && <FieldDescription>English: {title.en}</FieldDescription>}
            </Field>

            <ol className="flex flex-col gap-3" aria-label={lang === "es" ? "Spanish text" : "Text"}>
              {blocks[lang].map((d, n) => {
                const Icon = BLOCK_ICON[d.kind];
                const en = lang === "es" ? englishOf(n) : undefined;
                const label = `${words.contentBlock[d.kind]} ${n + 1}`;
                return (
                  <li key={d.key}>
                    <Card><CardBody className="gap-0 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-secondary">
                        <Icon aria-hidden className="size-4" />
                        {words.contentBlock[d.kind]}
                      </span>
                      <span className="flex gap-1">
                        <Button size="sm" variant="ghost" className="btn-square" aria-label={`Move ${label} up`} disabled={n === 0} onClick={() => move(n, -1)}>
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button size="sm" variant="ghost" className="btn-square" aria-label={`Move ${label} down`} disabled={n === blocks[lang].length - 1} onClick={() => move(n, 1)}>
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="btn-square"
                          aria-label={`Remove ${label}`}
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
                        {en && <FieldDescription>English: {en.text}</FieldDescription>}
                      </Field>
                    )}
                    {(d.kind === "text" || d.kind === "list") && (
                      <Field>
                        <FieldLabel className="sr-only">{label}</FieldLabel>
                        <FieldControl
                          lang={lang}
                          render={<Textarea rows={d.kind === "list" ? 4 : 5} />}
                          value={d.text}
                          maxLength={CONTENT_LIMITS.text}
                          onChange={(e) => setBlock(d.key, { text: e.currentTarget.value })}
                        />
                        <FieldDescription>
                          {d.kind === "list" ? "One item a line." : "Put ** around words to make them bold."}
                          {en && ` English: ${en.text.replaceAll("\n", " · ")}`}
                        </FieldDescription>
                      </Field>
                    )}
                    {d.kind === "link" && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field>
                          <FieldLabel>Words to show</FieldLabel>
                          <FieldControl lang={lang} value={d.text} maxLength={200} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { text: e.target.value })} />
                          {en && <FieldDescription>English: {en.text}</FieldDescription>}
                        </Field>
                        <Field>
                          <FieldLabel>Address</FieldLabel>
                          <FieldControl type="url" inputMode="url" value={d.href} maxLength={500} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBlock(d.key, { href: e.target.value })} />
                          <FieldDescription>Starts with https://, mailto: or tel:</FieldDescription>
                        </Field>
                      </div>
                    )}
                    </CardBody></Card>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Add a block">
              <span className="text-sm text-secondary">Add</span>
              {CONTENT_BLOCK_KINDS.map((k) => {
                const Icon = BLOCK_ICON[k];
                return (
                  <Button key={k} size="sm" disabled={blocks[lang].length >= CONTENT_LIMITS.blocks} onClick={() => setBlocks((b) => ({ ...b, [lang]: [...b[lang], blank(k)] }))}>
                    <Icon aria-hidden />
                    {words.contentBlock[k]}
                  </Button>
                );
              })}
              {lang === "es" && spanish && (
                <Button size="sm" variant="ghost" color="error" className="ms-auto" onClick={dropSpanish}>
                  Remove the Spanish version
                </Button>
              )}
            </div>

            <p className="text-sm text-secondary">No client names or details here. Anything about one client belongs in their plan or documents.</p>
          </CardBody>
        </Card>

        {draft && draft.versions.length > 0 && (
          <Card>
            <CardBody className="gap-3">
              <Heading level={2} className="text-lg">Versions</Heading>
              <ul className="flex flex-col gap-1.5 text-sm">
                {draft.versions.map((v) => (
                  <li key={v.version} className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">Version {v.version}</span>
                    <span className="text-secondary">
                      {new Date(`${v.at.day}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}, {clock(v.at.time)}
                      {v.by ? ` · ${v.by}` : ""}
                    </span>
                    {v.version === draft.liveVersion && (
                      <Badge size="sm" variant="soft" color="success">
                        What people see
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <Card>
          <CardBody className="gap-5">
            <Fieldset>
              <FieldsetLegend>Kind</FieldsetLegend>
              <RadioGroup value={kind} onValueChange={(v) => setKind(v as ContentKind)} color="primary">
                <RadioOption value="announcement">Announcement, with a last day</RadioOption>
                <RadioOption value="article">Library article, stays until taken down</RadioOption>
              </RadioGroup>
            </Fieldset>
            {kind === "announcement" && (
              <Field>
                <FieldLabel>Last day</FieldLabel>
                <FieldControl type="date" min={today} value={endsOn} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEndsOn(e.target.value)} />
                <FieldDescription>It leaves Today and the lists after this day.</FieldDescription>
              </Field>
            )}
            <div className="flex flex-col gap-2">
              <Checkbox color="primary" checked={requireConfirm} onChange={(e) => setRequireConfirm(e.target.checked)} disabled={audience.includes("public")}>
                Ask staff to confirm they read it
              </Checkbox>
              <Checkbox color="primary" checked={pinned} onChange={(e) => setPinned(e.target.checked)}>
                Pin it on Today
              </Checkbox>
              {audience.includes("public") && <p className="text-sm text-secondary">The public website can&apos;t ask for a confirmation.</p>}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="gap-5">
            <Fieldset>
              <FieldsetLegend>Staff who see it</FieldsetLegend>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {STAFF_AUDIENCES.map((a) => (
                  <Checkbox key={a} color="primary" checked={audience.includes(a)} onChange={(e) => setAudience((l) => toggle(l, a, e.target.checked))}>
                    {words.contentAudience[a]}
                  </Checkbox>
                ))}
              </div>
            </Fieldset>
            <Fieldset>
              <FieldsetLegend>Outside the office</FieldsetLegend>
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
                    {a === "public" ? "Public website, on the Resources page" : `${words.contentAudience[a]}, in the portal`}
                  </Checkbox>
                ))}
              </div>
            </Fieldset>
            {regions.length > 1 && staffAudience.length > 0 && (
              <Fieldset>
                <FieldsetLegend>Only staff in (optional)</FieldsetLegend>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {regions.map((r) => (
                    <Checkbox key={r} color="primary" checked={chosenRegions.includes(r)} onChange={(e) => setRegions((l) => toggle(l, r, e.target.checked))}>
                      {r}
                    </Checkbox>
                  ))}
                </div>
                <p className="text-sm text-secondary">None ticked is every region.</p>
              </Fieldset>
            )}
            <p className="text-sm font-semibold" aria-live="polite">
              {staffAudience.length ? (reach === null ? "Counting…" : `${reach} staff ${reach === 1 ? "member sees" : "members see"} this`) : "No staff see this"}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="gap-4">
            <Fieldset>
              <FieldsetLegend>Publish</FieldsetLegend>
              <RadioGroup value={when} onValueChange={(v) => setWhen(v as "now" | "later")} color="primary">
                <RadioOption value="now">{live ? "Replace the published version now" : "Now"}</RadioOption>
                <RadioOption value="later">At a set time</RadioOption>
              </RadioGroup>
            </Fieldset>
            {when === "later" && (
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel>Day</FieldLabel>
                  <FieldControl type="date" min={today} value={at.day} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAt((x) => ({ ...x, day: e.target.value }))} />
                </Field>
                <Field>
                  <FieldLabel>Time</FieldLabel>
                  <FieldControl type="time" value={at.time} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAt((x) => ({ ...x, time: e.target.value }))} />
                  <FieldDescription>Your time, now {clock(now.time)}</FieldDescription>
                </Field>
              </div>
            )}
            {!spanish && audience.some((a) => (OUTSIDE_AUDIENCES as readonly string[]).includes(a)) && (
              <Alert color="warning" variant="soft">
                <AlertDescription>Families and the public may read Spanish. Without a Spanish version they see English with a note.</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap gap-2">
              <Button color="primary" disabled={pending} onClick={onPublish}>
                {pending ? "Saving…" : publishLabel}
              </Button>
              <Button disabled={pending} onClick={onSave}>
                {live ? "Save without publishing" : "Save draft"}
              </Button>
              {id && (
                <Link href={`/library/${id}`} className="btn btn-ghost">
                  <Eye aria-hidden />
                  Preview
                </Link>
              )}
            </div>
            <p className="text-sm text-secondary">Staff get no email or text about it. It shows on their Today{requireConfirm ? " until they confirm" : ""}.</p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
