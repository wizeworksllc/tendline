import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Heading, Input, Table } from "@wizeworks/silicaui-react";
import type { ContentShelf, ContentSummary, PortalDocument, PortalDocuments, PortalMe } from "@tendline/contracts";
import { BookOpen, ChevronRight, Download, FileText, Megaphone, PenLine, Search } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { LanguageLink, PAGE, TopBar } from "@/components/top-bar";
import { api, apiJson, getBranding } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";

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

  const dateLine = (d: PortalDocument) => {
    const day = longDay(d.date, lang, today);
    // A family needs what kind of file it is, not its size in bytes.
    if (d.kind === "file") return [terms.documentKind[d.fileKind!], t.sharedOn(day), d.contentType ? t.fileType[d.contentType] : null].filter(Boolean).join(" · ");
    const when = d.state === "final" ? t.finalOn(day) : t.sentOn(day);
    return d.version && d.version > 1 ? `${when} · ${t.version(d.version)}` : when;
  };

  return (
    <>
      <TopBar title={t.documents} language={<LanguageLink to={other} label={t.otherLanguage} back="/documents" />} />
      <main className={`${PAGE} flex flex-col gap-4 md:gap-5`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{t.documentsLede}</p>
        {list.items.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState icon={<FileText aria-hidden />} title={t.documents} description={t.noDocuments} />
            </CardBody>
          </Card>
        ) : (
          <>
          {/* A phone or tablet: one list, each row the width of the screen. */}
          <Card className="lg:hidden">
            <CardBody className="py-1">
              <ul className="flex flex-col">
                {list.items.map((d) => (
                  <li key={`${d.kind}-${d.id}`} className="border-t border-base-300 first:border-t-0">
                    <DocumentRow d={d} me={me} line={dateLine(d)} t={t} />
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
          {/* A computer: a table with room for each detail. */}
          <Card className="hidden lg:flex">
            <Table size="sm">
              <caption className="sr-only">{t.documents}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.colDocument}</th>
                  {me.clients.length > 1 && <th scope="col">{t.colFor}</th>}
                  <th scope="col">{t.colDetails}</th>
                  <th scope="col">{t.colStatus}</th>
                  <th scope="col">
                    <span className="sr-only">{t.opensFile}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((d) => (
                  <DocumentLine key={`${d.kind}-${d.id}`} d={d} many={me.clients.length > 1} line={dateLine(d)} t={t} />
                ))}
              </tbody>
            </Table>
          </Card>
          </>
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
 * Each item opens its page. One column on a phone; two once the card is 48rem wide, three from 80rem.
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
            <Card>
              <CardBody className="@container py-1">
                <ul aria-labelledby={`shelf-${g.id}`} className={`grid grid-cols-1 ${COLUMNS[Math.min(g.items.length, 3)]}`}>
                  {g.items.map((x) => (
                    <ShelfItem key={x.id} x={x} lang={lang} today={today} t={t} />
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>
        ))
      )}
    </section>
  );
}

/** Columns never outnumber the items: one item takes the full width, two never leave a third column empty. */
const COLUMNS: Record<number, string> = { 1: "", 2: "@3xl:grid-cols-2 @3xl:gap-x-10", 3: "@3xl:grid-cols-2 @3xl:gap-x-10 @7xl:grid-cols-3" };

function ShelfItem({ x, lang, today, t }: { x: ContentSummary; lang: Words["lang"]; today: string; t: Words["t"] }) {
  const Icon = x.kind === "announcement" ? Megaphone : BookOpen;
  return (
    <li className="border-t border-base-300 first:border-t-0 @3xl:[&:nth-child(2)]:border-t-0 @7xl:[&:nth-child(3)]:border-t-0">
      <Link href={`/library/${x.id}`} className="flex min-h-16 items-start gap-3 py-3 text-base-content no-underline">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
          <Icon className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {/* The group heading names the kind. */}
          <span className="text-sm text-secondary">
            {/* An item that asks for a confirmation names who asks; a guide otherwise says how long it takes to read. */}
            {[longDay(x.publishedOn, lang, today), x.askedBy ? t.askedBy(x.askedBy.name, x.askedBy.title) : x.kind === "article" ? t.readMinutes(x.readMinutes) : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="font-semibold">{x.title}</span>
          {x.summary && <span className="line-clamp-2 text-sm text-secondary">{x.summary}</span>}
        </span>
        {x.toConfirm && (
          <Badge color="warning" variant="soft" className="shrink-0">
            {t.toConfirm}
          </Badge>
        )}
        {x.fallback && (
          <Badge color="neutral" variant="soft" className="shrink-0">
            {t.itemFallback}
          </Badge>
        )}
        <ChevronRight aria-hidden className="mt-2.5 size-4.5 shrink-0" />
      </Link>
    </li>
  );
}

/**
 * A file's open control, the same at every width: a small square button at the right of the row, named
 * for the file. It opens in a new tab. It sits over the row's own link (row-link-over), and both go to the
 * same place, so the row still opens on a click anywhere.
 */
function OpenFile({ d, t }: { d: PortalDocument; t: Words["t"] }) {
  return (
    <a href={`/files/${d.id}`} target="_blank" rel="noopener" aria-label={t.openFile(d.title)} title={t.opensFile} className="btn btn-ghost btn-sm btn-square row-link-over shrink-0">
      <Download aria-hidden className="size-4.5" />
    </a>
  );
}

const docIcon = (toSign: boolean) => `grid size-9 shrink-0 place-items-center rounded-field ${toSign ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`;

/** One document as a list row on a phone or tablet. The name is the link, stretched over the row. */
function DocumentRow({ d, me, line, t }: { d: PortalDocument; me: PortalMe; line: string; t: Words["t"] }) {
  const toSign = d.state === "to_sign";
  const Icon = toSign ? PenLine : FileText;
  const name = (
    <>
      {d.title}
      {me.clients.length > 1 && <span className="font-normal text-secondary"> · {d.client.name}</span>}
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
      {d.kind === "plan" && (
        <Badge color={toSign ? "warning" : d.state === "final" ? "success" : "neutral"} variant="soft" className="shrink-0">
          {toSign ? t.toSign : d.state === "final" ? t.final : t.waiting}
        </Badge>
      )}
      {d.kind === "file" ? <OpenFile d={d} t={t} /> : <ChevronRight aria-hidden className="size-4.5 shrink-0" />}
    </div>
  );
}

/** One document as a table row. Its name is the link, stretched over the row; a file opens in a new tab. */
function DocumentLine({ d, many, line, t }: { d: PortalDocument; many: boolean; line: string; t: Words["t"] }) {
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
      {/* A plan's state; a shared file has none, so the cell stays empty. */}
      <td>
        {d.kind === "plan" && (
          <Badge color={toSign ? "warning" : d.state === "final" ? "success" : "neutral"} variant="soft">
            {toSign ? t.toSign : d.state === "final" ? t.final : t.waiting}
          </Badge>
        )}
      </td>
      <td className="w-px text-right">{d.kind === "file" ? <OpenFile d={d} t={t} /> : <ChevronRight aria-hidden className="ml-auto size-4.5" />}</td>
    </tr>
  );
}
