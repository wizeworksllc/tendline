import type { ElementType } from "react";
import { Badge, Card, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { WhatsNew, WhatsNewItem } from "@tendline/contracts";
import { LOCALES, releasePlaceName, whatsNewWords, type Lang, type Terminology } from "@tendline/i18n";
import { ChevronRight } from "../../icons";
import { UnreadBadge } from "./unread-badge";

const TONE = { new: "primary", changed: "neutral", fixed: "success" } as const satisfies Record<WhatsNewItem["kind"], string>;

/** What a change is, in one word. Shared by the apps, the console and the website. */
export function ChangeKind({ kind, text }: { kind: keyof typeof TONE | "internal"; text: string }) {
  return (
    <Badge variant="soft" color={kind === "internal" ? "neutral" : TONE[kind]} className="shrink-0 whitespace-nowrap">
      {text}
    </Badge>
  );
}

/** "December 21, 2026" from "2026-12-21": a plain day, the same on every clock. */
export const releaseDay = (day: string, lang: Lang) => new Date(`${day}T12:00:00Z`).toLocaleDateString(LOCALES[lang], { dateStyle: "long", timeZone: "UTC" });

/**
 * REL-18 (D-115): one card for each release, newest first. A row says what the
 * change is, and opens the page it is on when the reader has that page. A change
 * for someone else names their app and opens nothing.
 */
export function ReleaseNotes({ releases, lang, terminology, linkAs, compact }: { releases: WhatsNew["releases"]; lang: Lang; terminology?: Terminology | undefined; linkAs: ElementType; compact?: boolean }) {
  const w = whatsNewWords(lang);
  return releases.map((r) => (
    <section key={r.version} aria-labelledby={`release-${r.version}`}>
      <Card className="@container overflow-hidden">
        <header className="flex items-center gap-3 px-4 py-4 @2xl:px-6">
          <Heading level={2} size={compact ? 6 : 5} id={`release-${r.version}`}>
            {releaseDay(r.date, lang)}
          </Heading>
          <UnreadBadge unread={r.unread} text={w.unread} />
          <span className="ms-auto text-sm text-secondary @max-md:hidden">{w.version(r.version)}</span>
        </header>
        <List>
          {r.items.map((item) => (
            <Change key={item.id} item={item} lang={lang} terminology={terminology} Link={linkAs} />
          ))}
        </List>
      </Card>
    </section>
  ));
}

function Change({ item, lang, terminology, Link }: { item: WhatsNewItem; lang: Lang; terminology: Terminology | undefined; Link: ElementType }) {
  const w = whatsNewWords(lang);
  const kind = <ChangeKind kind={item.kind} text={w.kind[item.kind]} />;
  const where = item.place ? releasePlaceName(item.place.id, lang, terminology) : item.forYou ? null : w.app[item.app as keyof typeof w.app];
  const { title, text } = item.words[lang];
  return (
    <ListRow className={`${item.place ? "row-link-host" : ""} flex items-center gap-4 rounded-none border-t border-base-300 px-4 py-4 @2xl:px-6`}>
      <span className="w-24 shrink-0 @max-2xl:hidden">{kind}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {item.place ? (
          <Link href={item.place.href} className="link link-hover row-link font-semibold">
            {title}
          </Link>
        ) : (
          <span className="font-semibold">{title}</span>
        )}
        <p className="max-w-prose text-sm text-secondary">{text}</p>
        {/* A phone: the kind and the page on one line under the words. */}
        <span className="mt-1 flex flex-wrap items-center gap-2 text-sm @2xl:hidden">
          {kind}
          {where && <span className={item.place ? undefined : "text-secondary"}>{where}</span>}
        </span>
      </div>
      {where && <span className={`shrink-0 text-sm @max-2xl:hidden ${item.place ? "font-semibold text-primary" : "text-secondary"}`}>{where}</span>}
      {/* The arrow's room is kept on a row with none, so the page names line up. */}
      {item.place ? <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" /> : <span aria-hidden className="size-4 shrink-0 @max-2xl:hidden" />}
    </ListRow>
  );
}
