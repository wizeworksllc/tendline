import { PageAlerts } from "@tendline/ui/alerts";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Heading, Input } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { ContentShelf, ContentSummary, PortalDocument, PortalDocuments } from "@tendline/contracts";
import { BookOpen, ChevronRight, Download, FileText, Megaphone, PenLine, Search } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { LanguageLink, PAGE, TopBar } from "@/components/top-bar";
import { api, apiJson, getBranding } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { DocumentList } from "./document-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.documents };
}

/** PORTAL-02: every plan sent to this person and every file staff shared, things to sign first. */
export default async function DocumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await signedIn();
  // Titles are not about clients, so the search can live in the address.
  const q = (await searchParams).q?.trim().slice(0, 80) ?? "";
  const [list, shelf, branding] = await Promise.all([apiJson<PortalDocuments>("/portal/documents"), getShelf(), getBranding()]);
  if (!list) notFound();
  const { lang, t, terms } = await words(me);
  const other = lang === "en" ? "es" : "en";
  const today = await readerToday();
  const many = me.clients.length > 1;
  const toSign = list.items.filter((d) => d.state === "to_sign");

  const dateLine = (d: PortalDocument) => {
    const day = longDay(d.date, lang, today);
    // A family needs what kind of file it is, not its size in bytes. A signed report reads like a shared one (PORTAL-02).
    if (d.fileKind) return [terms.documentKind[d.fileKind], t.sharedOn(day), d.contentType ? t.fileType[d.contentType] : null, d.version && d.version > 1 ? t.version(d.version) : null].filter(Boolean).join(" · ");
    const when = d.state === "final" ? t.finalOn(day) : t.sentOn(day);
    return d.version && d.version > 1 ? `${when} · ${t.version(d.version)}` : when;
  };

  return (
    <>
      <TopBar title={t.documents} language={<LanguageLink to={other} label={t.otherLanguage} back="/documents" />} />
      <main className={`${PAGE} flex flex-col gap-page`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{t.documentsLede}</p>
        <PageAlerts
          name="documents"
          groups={[
            {
              key: "sign",
              tone: "warning",
              ids: toSign.map((d) => `${d.id}-${d.version ?? 1}`),
              items: toSign.map((d) => ({ id: d.id, title: d.title, text: many ? `${d.client.name} · ${dateLine(d)}` : dateLine(d), act: { label: t.reviewAndSign, href: `/plans/${d.id}` } })),
            },
          ]}
        />
        {list.items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<FileText aria-hidden />} title={t.documents} description={t.noDocuments} />
            </CardBody>
          </Card>
        ) : (
          <DocumentList
            lang={lang}
            many={many}
            rows={list.items.map((d) => ({
              key: `${d.kind}-${d.id}`,
              // The "For" name only when the page shows it: initials for a house, the full name for a family.
              find: many ? `${d.title} ${d.client.name}` : d.title,
              row: <DocumentRow d={d} many={many} line={dateLine(d)} lang={lang} t={t} />,
              line: <DocumentLine d={d} many={many} line={dateLine(d)} lang={lang} t={t} />,
            }))}
          />
        )}
        {shelf && shelf.items.length > 0 && <Shelf items={shelf.items} q={q} agency={branding!.displayName} lang={lang} today={today} t={t} />}
      </main>
    </>
  );
}

/** CONTENT-02: the agency's news and guides. The documents come first, so a failed call leaves this part out. */
async function getShelf(): Promise<ContentShelf | null> {
  const res = await api("/portal/content");
  return res.ok ? ((await res.json()) as ContentShelf) : null;
}

type Words = Awaited<ReturnType<typeof words>>;

/**
 * CONTENT-02, CONTENT-06: the agency's news, then its guides, with a search over titles and summaries.
 * Each item is a card that opens its page (D-105). One column on a phone; two once the section is 48rem wide, three from 56rem.
 * The heading sits at the left and the search at the right, above the cards (ListToolbar, "Search on list pages" in layout.md).
 */
function Shelf({ items, q, agency, lang, today, t }: { items: ContentSummary[]; q: string; agency: string; lang: Words["lang"]; today: string; t: Words["t"] }) {
  const needles = q.toLocaleLowerCase(lang).split(/\s+/).filter(Boolean);
  const shown = needles.length ? items.filter((x) => needles.every((w) => `${x.title} ${x.summary}`.toLocaleLowerCase(lang).includes(w))) : items;
  const groups = [
    { id: "news", label: t.news, items: shown.filter((x) => x.kind === "announcement") },
    { id: "guides", label: t.guides, items: shown.filter((x) => x.kind === "article") },
  ].filter((g) => g.items.length > 0);
  return (
    <section aria-labelledby="from-agency" className="flex flex-col gap-2 pt-2 md:gap-3">
      <ListToolbar
        start={
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level={2} size={5} id="from-agency">{t.fromAgency(agency)}</Heading>
            <p className="max-w-prose text-sm text-secondary md:text-base">{t.fromAgencyLede}</p>
          </div>
        }
      >
        <form role="search" action="/documents#from-agency" className="relative w-full sm:w-72">
          <label htmlFor="shelf-q" className="sr-only">{t.shelfSearch}</label>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
          <Input id="shelf-q" name="q" type="search" defaultValue={q} placeholder={t.shelfSearch} className="w-full pl-9" enterKeyHint="search" />
        </form>
      </ListToolbar>
      {groups.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Search aria-hidden />}
              title={t.noMatches(q)}
              description={t.noMatchesText}
              actions={
                <Link href="/documents#from-agency" className="btn">
                  {t.clearSearch}
                </Link>
              }
            />
          </CardBody>
        </Card>
      ) : (
        groups.map((g) => (
          <div key={g.id} className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id={`shelf-${g.id}`}>{g.label}</Heading>
            <div className="@container">
              <ul aria-labelledby={`shelf-${g.id}`} className={`grid grid-cols-1 gap-3 md:gap-4 ${COLUMNS[Math.min(g.items.length, 3)]}`}>
                {g.items.map((x) => (
                  <ShelfItem key={x.id} x={x} lang={lang} today={today} t={t} />
                ))}
              </ul>
            </div>
          </div>
        ))
      )}
    </section>
  );
}

/** Columns never outnumber the items: one item takes the full width, two never leave a third column empty. */
const COLUMNS: Record<number, string> = { 1: "", 2: "@3xl:grid-cols-2", 3: "@3xl:grid-cols-2 @4xl:grid-cols-3" };

function ShelfItem({ x, lang, today, t }: { x: ContentSummary; lang: Words["lang"]; today: string; t: Words["t"] }) {
  const Icon = x.kind === "announcement" ? Megaphone : BookOpen;
  return (
    <li className="flex">
      <Link href={`/library/${x.id}`} className={clickableCardClasses({ className: "w-full gap-1.5 px-4 py-3.5 text-base-content no-underline md:px-5 md:py-4" })}>
        {/* The group heading names the kind. An item that asks for a confirmation names who asks; a guide otherwise says how long it takes to read. */}
        <span className="flex items-center gap-2 text-sm text-secondary">
          <Icon aria-hidden className="size-4 shrink-0" />
          {[longDay(x.publishedOn, lang, today), x.askedBy ? t.askedBy(x.askedBy.name, x.askedBy.title) : x.kind === "article" ? t.readMinutes(x.readMinutes) : null]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="font-semibold md:text-lg">{x.title}</span>
        {x.summary && <span className="line-clamp-3 text-sm text-secondary">{x.summary}</span>}
        {(x.toConfirm || x.fallback) && (
          <span className="mt-1 flex flex-wrap gap-2">
            {x.toConfirm && (
              <Badge color="warning" variant="soft">
                {t.toConfirm}
              </Badge>
            )}
            {x.fallback && (
              <Badge color="neutral" variant="soft">
                {t.itemFallback}
              </Badge>
            )}
          </span>
        )}
      </Link>
    </li>
  );
}

/**
 * The control at a row's end, the same at every width. A file's is a small square button named for the file,
 * which opens it in a new tab. A signed report's downloads its PDF. Each sits over the row's own link
 * (row-link-over), so the row still opens on a click anywhere. A plan to sign or in use ends in a chevron.
 */
function RowEnd({ d, lang, t, className }: { d: PortalDocument; lang: Words["lang"]; t: Words["t"]; className: string }) {
  const button = "btn btn-ghost btn-sm btn-square row-link-over shrink-0";
  if (d.kind === "file")
    return (
      <a href={`/files/${d.id}`} target="_blank" rel="noopener" aria-label={t.openFile(d.title)} title={t.opensFile} className={button}>
        <Download aria-hidden className="size-4.5" />
      </a>
    );
  if (d.state === "report")
    return (
      <a href={`/plans/${d.id}/pdf?lang=${lang}`} download aria-label={t.pdfLabel(d.title, d.version!)} title={t.pdf} className={button}>
        <Download aria-hidden className="size-4.5" />
      </a>
    );
  return <ChevronRight aria-hidden className={className} />;
}

/** A plan's state. A shared file and a signed report have none: they are there to read, never "in use" (PORTAL-02). */
function StateBadge({ d, t, className }: { d: PortalDocument; t: Words["t"]; className?: string }) {
  if (d.kind === "file" || d.state === "report") return null;
  const toSign = d.state === "to_sign";
  return (
    <Badge color={toSign ? "warning" : d.state === "final" ? "success" : "neutral"} variant="soft" className={className}>
      {toSign ? t.toSign : d.state === "final" ? t.final : t.waiting}
    </Badge>
  );
}

const docIcon = (toSign: boolean) => `grid size-9 shrink-0 place-items-center rounded-field ${toSign ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`;

type RowProps = { d: PortalDocument; many: boolean; line: string; lang: Words["lang"]; t: Words["t"] };

/** One document as a list row on a phone or tablet. The name is the link, stretched over the row. */
function DocumentRow({ d, many, line, lang, t }: RowProps) {
  const toSign = d.state === "to_sign";
  const Icon = toSign ? PenLine : FileText;
  const name = (
    <>
      {d.title}
      {many && <span className="font-normal text-secondary"> · {d.client.name}</span>}
    </>
  );
  return (
    <div className="row-link-host -mx-2 flex min-h-16 items-center gap-3 rounded-field px-2 py-3">
      <span aria-hidden className={docIcon(toSign)}>
        <Icon className="size-4.5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {d.kind === "plan" ? (
          <Link href={`/plans/${d.id}`} className="row-link font-semibold text-base-content no-underline">
            {name}
          </Link>
        ) : (
          <a href={`/files/${d.id}`} target="_blank" rel="noopener" className="row-link font-semibold text-base-content no-underline">
            {name}
          </a>
        )}
        <span className="text-sm text-secondary">{line}</span>
      </span>
      <StateBadge d={d} t={t} className="shrink-0" />
      <RowEnd d={d} lang={lang} t={t} className="size-4.5 shrink-0" />
    </div>
  );
}

/** One document as a table row. Its name is the link, stretched over the row; a file opens in a new tab. */
function DocumentLine({ d, many, line, lang, t }: RowProps) {
  const toSign = d.state === "to_sign";
  const Icon = toSign ? PenLine : FileText;
  const name = (
    <span className="inline-flex items-center gap-3">
      <span aria-hidden className={docIcon(toSign)}>
        <Icon className="size-4.5" />
      </span>
      <span className="font-semibold">{d.title}</span>
    </span>
  );
  return (
    <tr className="row-link-host">
      <th scope="row" className="font-normal">
        {d.kind === "plan" ? (
          <Link href={`/plans/${d.id}`} className="row-link text-base-content no-underline">
            {name}
          </Link>
        ) : (
          <a href={`/files/${d.id}`} target="_blank" rel="noopener" className="row-link text-base-content no-underline">
            {name}
          </a>
        )}
      </th>
      {many && <td>{d.client.name}</td>}
      <td className="text-secondary">{line}</td>
      {/* A plan's state; a shared file or report has none, so the cell stays empty. */}
      <td>
        <StateBadge d={d} t={t} />
      </td>
      <td className="w-px text-right">
        <RowEnd d={d} lang={lang} t={t} className="ml-auto size-4.5" />
      </td>
    </tr>
  );
}
