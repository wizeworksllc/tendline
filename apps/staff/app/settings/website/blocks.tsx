"use client";

import { useState, useTransition } from "react";
import { Badge, Button, Card, CardBody, Switch } from "@wizeworks/silicaui-react";
import { AUDIENCES, BLOCK_FIELDS, BLOCK_BODY_MAX, BLOCK_TITLE_MAX, FACT_LABEL_MAX, FACT_VALUE_MAX, MAX_FACTS, MOVABLE_BLOCKS, type MovableBlockKind, type WebsiteBlock } from "@tendline/contracts";
import { siteWords } from "@tendline/i18n";
import { ArrowDown, ArrowUp } from "@tendline/ui/icons";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { orderBlocks, saveBlock, setBlockEnabled } from "./actions";

const en = siteWords("en");

/** What each section shows, and when it leaves itself off the page. */
const ABOUT: Record<WebsiteBlock["kind"], string> = {
  hero: "Who you serve, the referral button, the crisis line and the home page photo. Always first.",
  facts: "Up to 4 short facts under the top of the page. Shows once you add one.",
  audiences: "One view each for coordinators, families and programs, with steps and a button.",
  services: "Each service you are vendored for, with its photo and codes.",
  team: "The people in Team on the website. Shows once you add someone.",
  how: "The three steps of a referral, and the referral button.",
  area: "Your Regional Centers and the counties you serve.",
  articles: "Your three newest public articles. Shows once you post one.",
  careers: "Up to three open roles and a link to all of them. Shows once a role is open.",
};

/** The default heading and text, shown as hints so the agency knows what a blank field shows. */
function defaults(kind: WebsiteBlock["kind"], agencyName: string): { title: string | null; body: string | null } {
  switch (kind) {
    case "hero":
      return { title: en.heroTitle, body: en.heroBody };
    case "audiences":
      return { title: en.whoTitle, body: null };
    case "services":
      return { title: en.whatWeDo, body: null };
    case "team":
      return { title: en.teamTitle, body: en.teamBody };
    case "how":
      return { title: en.howReferralsWork, body: en.howReferralsBody };
    case "area":
      return { title: en.whereWeWork, body: null };
    case "articles":
      return { title: en.fromAgency(agencyName), body: null };
    case "careers":
      return { title: en.careersTitle, body: en.careersBody };
    default:
      return { title: null, body: null };
  }
}

const blank = (d: string | null) => (d ? `Leave blank to show: "${d}"` : "Leave blank to show nothing here");

/** Both languages of one text, side by side on a wide dialog. */
function TwoLanguages({ label, name, en: enValue, es: esValue, max, hint, long }: { label: string; name: string; en?: string; es?: string; max: number; hint?: string; long?: boolean }) {
  const Field = long ? TextAreaField : TextField;
  return (
    <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
      <Field label={`${label} in English`} name={`${name}En`} defaultValue={enValue} maxLength={max} hint={hint} {...(long ? { rows: 3 } : {})} />
      <Field label={`${label} in Spanish`} name={`${name}Es`} defaultValue={esValue} maxLength={max} {...(long ? { rows: 3 } : {})} />
    </div>
  );
}

/** WEB-10: the agency's own words for one section. */
function EditBlockDialog({ block, agencyName }: { block: WebsiteBlock; agencyName: string }) {
  const has = BLOCK_FIELDS[block.kind];
  const d = defaults(block.kind, agencyName);
  const name = words.websiteBlock[block.kind];
  return (
    <FormDialog
      trigger={<Button size="sm" variant="ghost">Edit</Button>}
      title={`Edit ${name.toLowerCase()}`}
      description="Write each text in English and Spanish. Clear both to go back to the default words."
      action={saveBlock.bind(null, block.kind)}
      submitLabel="Save"
      size="lg"
    >
      {(v) => (
        <>
          {has.title && <TwoLanguages label="Heading" name="title" en={v?.titleEn ?? block.title?.en} es={v?.titleEs ?? block.title?.es} max={BLOCK_TITLE_MAX} hint={blank(d.title)} />}
          {has.body && <TwoLanguages label="Text" name="body" en={v?.bodyEn ?? block.body?.en} es={v?.bodyEs ?? block.body?.es} max={BLOCK_BODY_MAX} hint={blank(d.body)} long />}
          {has.facts &&
            Array.from({ length: MAX_FACTS }, (_, i) => {
              const f = block.facts[i];
              return (
                <fieldset key={i} className="flex flex-col gap-3 border-t border-base-300 pt-4 first:border-t-0 first:pt-0">
                  <legend className="mb-1 font-semibold">{`Fact ${i + 1}`}</legend>
                  <TwoLanguages label="Fact" name={`fact${i}Value`} en={v?.[`fact${i}ValueEn`] ?? f?.value.en} es={v?.[`fact${i}ValueEs`] ?? f?.value.es} max={FACT_VALUE_MAX} hint={i === 0 ? 'Short and true: "Day and night"' : undefined} />
                  <TwoLanguages label="Line under it" name={`fact${i}Label`} en={v?.[`fact${i}LabelEn`] ?? f?.label.en} es={v?.[`fact${i}LabelEs`] ?? f?.label.es} max={FACT_LABEL_MAX} hint={i === 0 ? '"on-call crisis line for our clients"' : undefined} />
                </fieldset>
              );
            })}
          {has.audiences &&
            AUDIENCES.map((a) => {
              const mine = block.audiences.find((x) => x.audience === a);
              return (
                <fieldset key={a} className="flex flex-col gap-3 border-t border-base-300 pt-4">
                  <legend className="mb-1 font-semibold">{words.audience[a]}</legend>
                  <TwoLanguages label="Heading" name={`${a}Title`} en={v?.[`${a}TitleEn`] ?? mine?.title?.en} es={v?.[`${a}TitleEs`] ?? mine?.title?.es} max={BLOCK_TITLE_MAX} hint={blank(en.audienceView[a].title)} />
                  <TwoLanguages label="Text" name={`${a}Body`} en={v?.[`${a}BodyEn`] ?? mine?.body?.en} es={v?.[`${a}BodyEs`] ?? mine?.body?.es} max={BLOCK_BODY_MAX} hint={blank(en.audienceView[a].body)} long />
                </fieldset>
              );
            })}
        </>
      )}
    </FormDialog>
  );
}

/** Whether the agency changed a section's words from the default ones. */
const ownWords = (b: WebsiteBlock) => Boolean(b.title || b.body || b.facts.length || b.audiences.length);

/**
 * WEB-10: the home page sections. Each one turns on or off at once (a Switch,
 * no Save button), moves up or down, and opens its own words in a dialog.
 */
export function HomeSections({ blocks, agencyName }: { blocks: WebsiteBlock[]; agencyName: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const movable = blocks.filter((b): b is WebsiteBlock & { kind: MovableBlockKind } => b.kind !== "hero");
  const run = (work: () => Promise<string | null>) =>
    start(async () => {
      setError(await work());
    });
  const move = (i: number, by: -1 | 1) => {
    const kinds = movable.map((b) => b.kind);
    [kinds[i], kinds[i + by]] = [kinds[i + by]!, kinds[i]!];
    run(() => orderBlocks(kinds));
  };

  return (
    <Card>
      <CardBody className="gap-0 px-5 py-1 sm:px-6">
        {error && <p role="alert" className="py-3 text-error">{error}</p>}
        <ol aria-busy={pending}>
          {blocks.map((b) => {
            const name = words.websiteBlock[b.kind];
            const i = movable.findIndex((m) => m.kind === b.kind);
            const fillable = Object.values(BLOCK_FIELDS[b.kind]).some(Boolean);
            return (
              <li key={b.kind} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 py-4 first:border-t-0">
                <span className="flex min-w-0 flex-[1_1_20rem] flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={`font-semibold ${b.enabled ? "" : "text-secondary"}`}>{name}</span>
                    {ownWords(b) && <Badge size="sm" variant="soft" color="primary">Own words</Badge>}
                  </span>
                  <span className="text-sm text-secondary">{ABOUT[b.kind]}</span>
                </span>
                <span className="flex items-center gap-1">
                  {fillable && <EditBlockDialog block={b} agencyName={agencyName} />}
                  {b.kind !== "hero" && (
                    <>
                      <Button size="sm" variant="ghost" className="btn-square" aria-label={`Move ${name} up`} disabled={pending || i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button size="sm" variant="ghost" className="btn-square" aria-label={`Move ${name} down`} disabled={pending || i === MOVABLE_BLOCKS.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown aria-hidden />
                      </Button>
                      <label className="ml-2 inline-flex min-w-14 items-center gap-2">
                        <Switch
                          color="primary"
                          size="sm"
                          aria-label={`Show ${name} on the home page`}
                          checked={b.enabled}
                          disabled={pending}
                          onCheckedChange={(next) => run(() => setBlockEnabled(b.kind as MovableBlockKind, next))}
                        />
                        <span aria-hidden className={`text-sm ${b.enabled ? "" : "text-secondary"}`}>{b.enabled ? "On" : "Off"}</span>
                      </label>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}
