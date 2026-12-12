import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { ContentShelf, ContentSummary, PortalDocument, PortalDocuments, PortalMe } from "@tendline/contracts";
import { BookOpen, ChevronRight, Download, FileText, Megaphone, PenLine } from "@tendline/ui/icons";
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

/** "120 KB", "1.4 MB". */
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** PORTAL-02: every plan sent to this person and every file staff shared, things to sign first. */
export default async function DocumentsPage() {
  const me = await signedIn();
  const [list, shelf, branding] = await Promise.all([apiJson<PortalDocuments>("/portal/documents"), getShelf(), getBranding()]);
  if (!list) notFound();
  const { lang, t, terms } = await words(me);
  const other = lang === "en" ? "es" : "en";
  const today = await readerToday();

  const dateLine = (d: PortalDocument) => {
    const day = longDay(d.date, lang, today);
    if (d.kind === "file") return [terms.documentKind[d.fileKind!], t.sharedOn(day), d.sizeBytes ? size(d.sizeBytes) : null].filter(Boolean).join(" · ");
    const when = d.state === "final" ? t.finalOn(day) : t.sentOn(day);
    return d.version && d.version > 1 ? `${when} · ${t.version(d.version)}` : when;
  };

  return (
    <>
      <TopBar title={t.documents} language={<LanguageLink to={other} label={t.otherLanguage} back="/documents" />} />
      <main className={`${PAGE} flex flex-col gap-3.5 md:gap-5`}>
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
            <CardBody className="px-4 py-1 md:px-5">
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
            <Table>
              <caption className="sr-only">{t.documents}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.colDocument}</th>
                  {me.clients.length > 1 && <th scope="col">{t.colFor}</th>}
                  <th scope="col">{t.colDetails}</th>
                  <th scope="col">{t.colStatus}</th>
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
        {shelf && shelf.items.length > 0 && <Shelf items={shelf.items} agency={branding!.displayName} lang={lang} today={today} t={t} terms={terms} />}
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

/** CONTENT-02, CONTENT-06: each item opens its page. One column on a phone; two once the card is 48rem wide, three from 80rem. */
function Shelf({ items, agency, lang, today, t, terms }: { items: ContentSummary[]; agency: string; lang: Words["lang"]; today: string; t: Words["t"]; terms: Words["terms"] }) {
  return (
    <section aria-labelledby="from-agency" className="flex flex-col gap-2 pt-2 md:gap-3">
      <Heading level={2} size={5} id="from-agency">{t.fromAgency(agency)}</Heading>
      <p className="max-w-prose text-sm text-secondary md:text-base">{t.fromAgencyLede}</p>
      <Card>
        <CardBody className="@container px-4 py-1 md:px-6">
          <ul className="grid grid-cols-1 @3xl:grid-cols-2 @3xl:gap-x-10 @7xl:grid-cols-3">
            {items.map((x) => {
              const Icon = x.kind === "announcement" ? Megaphone : BookOpen;
              return (
                <li key={x.id} className="border-t border-base-300 first:border-t-0 @3xl:[&:nth-child(2)]:border-t-0 @7xl:[&:nth-child(3)]:border-t-0">
                  <Link href={`/library/${x.id}`} className="flex min-h-16 items-start gap-3 py-3 text-base-content no-underline">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-field bg-primary/10 text-primary">
                      <Icon className="size-4.5" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm text-secondary">{terms.contentKind[x.kind]} · {longDay(x.publishedOn, lang, today)}</span>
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
            })}
          </ul>
        </CardBody>
      </Card>
    </section>
  );
}

function DocumentRow({ d, me, line, t }: { d: PortalDocument; me: PortalMe; line: string; t: Awaited<ReturnType<typeof words>>["t"] }) {
  const toSign = d.state === "to_sign";
  const Icon = toSign ? PenLine : FileText;
  const content = (
    <>
      <span
        aria-hidden
        className={`grid size-9 shrink-0 place-items-center rounded-field ${toSign ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`}
      >
        <Icon className="size-4.5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">
          {d.title}
          {me.clients.length > 1 && <span className="font-normal text-secondary"> · {d.client.name}</span>}
        </span>
        <span className="text-sm text-secondary">{line}</span>
      </span>
      {d.kind === "plan" && (
        <Badge color={toSign ? "warning" : d.state === "final" ? "success" : "neutral"} variant="soft" className="shrink-0">
          {toSign ? t.toSign : d.state === "final" ? t.final : t.waiting}
        </Badge>
      )}
      {d.kind === "file" ? <Download aria-label={t.opensFile} className="size-4.5 shrink-0 text-secondary" /> : <ChevronRight aria-hidden className="size-4.5 shrink-0" />}
    </>
  );
  const row = "flex min-h-16 items-center gap-3 py-3 text-base-content no-underline";
  return d.kind === "plan" ? (
    <Link href={`/plans/${d.id}`} className={row}>
      {content}
    </Link>
  ) : (
    <a href={`/files/${d.id}`} target="_blank" rel="noopener" className={row}>
      {content}
    </a>
  );
}

/** One document as a table row. Its name is the link; a file opens in a new tab. */
function DocumentLine({ d, many, line, t }: { d: PortalDocument; many: boolean; line: string; t: Awaited<ReturnType<typeof words>>["t"] }) {
  const toSign = d.state === "to_sign";
  const Icon = toSign ? PenLine : FileText;
  const name = (
    <span className="inline-flex items-center gap-3">
      <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-field ${toSign ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`}>
        <Icon className="size-4.5" />
      </span>
      <span className="font-semibold">{d.title}</span>
      {d.kind === "file" && <Download aria-label={t.opensFile} className="size-4 shrink-0 text-secondary" />}
    </span>
  );
  return (
    <tr>
      <th scope="row" className="font-normal">
        {d.kind === "plan" ? (
          <Link href={`/plans/${d.id}`} className="link link-hover text-base-content">
            {name}
          </Link>
        ) : (
          <a href={`/files/${d.id}`} target="_blank" rel="noopener" className="link link-hover text-base-content">
            {name}
          </a>
        )}
      </th>
      {many && <td>{d.client.name}</td>}
      <td className="text-secondary">{line}</td>
      <td>
        {d.kind === "plan" ? (
          <Badge color={toSign ? "warning" : d.state === "final" ? "success" : "neutral"} variant="soft">
            {toSign ? t.toSign : d.state === "final" ? t.final : t.waiting}
          </Badge>
        ) : (
          <span className="text-secondary">—</span>
        )}
      </td>
    </tr>
  );
}
