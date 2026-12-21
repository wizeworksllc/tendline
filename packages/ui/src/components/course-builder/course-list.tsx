"use client";

import { useState, type ElementType, type ReactNode } from "react";
import { Alert, AlertContent, AlertTitle, Badge, Button, Card, CardBody, EmptyState, Pagination, SearchInput, Table, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import { COURSE_VIEWS, type CourseStatus, type CourseView, type Localized } from "@tendline/contracts";
import { courseBuilderWords, localize, type Lang } from "@tendline/i18n";
import { ChevronRight, GraduationCap } from "../../icons";
import { ListToolbar } from "../list-toolbar/list-toolbar";
import { courseHref, editHref } from "./app";
import { CourseBadge } from "./badges";
import { length } from "./lines";

/** One course in the list, as the office or the console fills it in. */
export interface CourseListRow {
  id: string;
  title: Localized;
  summary: Localized | null;
  status: CourseStatus;
  unfinished: number;
  lessons: number;
  minutes: number;
  /** "9 of 14"; null when nobody has it. */
  finished: string | null;
  /** The day it last changed, as the page writes it, and who changed it. */
  changedOn: string;
  changedBy: string;
  /** The app's own columns, in the order of `columns`. */
  more?: string[];
}

const PER_PAGE = 25;
const SHOWN = 3;

const inView = (c: CourseListRow, view: CourseView) => (view === "retired" ? c.status === "retired" : view === "drafts" ? c.status === "draft" : c.status !== "retired");
/** A course nobody has yet opens on its builder, for someone who may write it; any other on its own page. */
const open = (c: CourseListRow, edits: boolean) => (edits && c.status === "draft" ? editHref(c.id) : courseHref(c.id));

/** What is waiting for someone: a draft to finish, or saved changes nobody sees. */
function ToDo({ rows, lang, Link }: { rows: CourseListRow[]; lang: Lang; Link: ElementType }) {
  const t = courseBuilderWords(lang).list;
  const [all, setAll] = useState(false);
  const waiting = rows.filter((c) => c.status === "draft" || c.status === "changed");
  if (!waiting.length) return null;
  return (
    <Alert color="warning" variant="soft">
      <AlertContent>
        <AlertTitle>{t.toDo}</AlertTitle>
        <ul className="flex flex-col gap-1">
          {(all ? waiting : waiting.slice(0, SHOWN)).map((c) => {
            const title = localize(c.title, lang);
            const act = c.status === "changed" ? t.review : c.unfinished ? t.finish : t.publish;
            return (
              <li key={c.id} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="font-semibold">{title}</span>
                <span className="min-w-0 flex-1 basis-64">{c.status === "changed" ? t.waiting(c.changedOn) : t.draftLeft(c.unfinished)}</span>
                <Link href={editHref(c.id)} className="link font-semibold" aria-label={`${act}: ${title}`}>
                  {act}
                </Link>
              </li>
            );
          })}
        </ul>
        {!all && waiting.length > SHOWN && (
          <Button type="button" size="sm" variant="link" className="self-start px-0" onClick={() => setAll(true)}>
            {t.seeMore}
          </Button>
        )}
      </AlertContent>
    </Alert>
  );
}

function CourseTable({ rows, columns, lang, Link, builds, edits, notGiven }: { rows: CourseListRow[]; columns: string[]; lang: Lang; Link: ElementType; builds: boolean; edits: boolean; notGiven: string }) {
  const w = courseBuilderWords(lang);
  const t = w.list;
  // An app with its own columns has no room for the size too; the course's page says it.
  const size = !columns.length;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.training}</caption>
        <thead>
          <tr>
            <th scope="col">{w.course}</th>
            {builds && <th scope="col">{t.status}</th>}
            {columns.map((c) => (
              <th key={c} scope="col" className="hidden @4xl:table-cell">{c}</th>
            ))}
            {size && <th scope="col" className="hidden text-end @3xl:table-cell">{t.lessons}</th>}
            {size && <th scope="col" className="hidden text-end @3xl:table-cell">{t.length}</th>}
            <th scope="col" className="text-end">{t.finished}</th>
            <th scope="col" className="hidden @3xl:table-cell">{t.changed}</th>
            <th scope="col" className="hidden w-8 @xl:table-cell" aria-hidden />
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="row-link-host">
              <th scope="row" className="font-normal">
                <span className="flex flex-col gap-0.5">
                  <Link href={open(c, edits)} className="link link-hover row-link font-semibold">
                    {localize(c.title, lang)}
                  </Link>
                  {c.summary && <span className="text-sm text-secondary">{localize(c.summary, lang)}</span>}
                  {/* With no room for the columns, what they say goes under the name. */}
                  <span className={`text-sm text-secondary ${size ? "@3xl:hidden" : "@4xl:hidden"}`}>{(size ? [t.lessonCount(c.lessons), length(c.minutes, lang)] : (c.more ?? []).map((x, n) => `${columns[n]}: ${x}`)).join(size ? ", " : ". ")}</span>
                </span>
              </th>
              {builds && (
                <td>
                  <CourseBadge status={c.status} lang={lang} />
                </td>
              )}
              {columns.map((name, n) => (
                <td key={name} className="hidden @4xl:table-cell">{c.more?.[n]}</td>
              ))}
              {size && <td className="hidden text-end tabular-nums @3xl:table-cell">{c.lessons}</td>}
              {size && <td className="hidden whitespace-nowrap text-end tabular-nums @3xl:table-cell">{length(c.minutes, lang)}</td>}
              <td data-label={t.finished} className="whitespace-nowrap text-end tabular-nums">{c.finished ?? <span className="text-secondary">{notGiven}</span>}</td>
              <td className="hidden @3xl:table-cell">
                <span className="flex flex-col gap-0.5">
                  <span className="whitespace-nowrap">{c.changedOn}</span>
                  <span className="text-sm text-secondary">{c.changedBy}</span>
                </span>
              </td>
              <td className="hidden @xl:table-cell">
                <ChevronRight aria-hidden className="size-4 text-secondary" />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/**
 * LMS-05 (D-118): the Training list, in the office and in the console: what is waiting,
 * the courses by state, and a search (OTrnList, OTrnConList, OTrnPhone). Someone who may
 * not build courses gets the live ones, with no tabs and no states. An operator who may
 * only look sees every course (`builds`) with nothing to do (`edits` off).
 */
export function CourseList({ rows, view, builds, edits = builds, lang, linkAs: Link, columns = [], notGiven, none }: { rows: CourseListRow[]; view: CourseView; builds: boolean; edits?: boolean; /** Shown when nobody has a course. */ notGiven?: string; lang: Lang; linkAs: ElementType; columns?: string[]; /** Shown when there is no course at all. */ none: ReactNode }) {
  const t = courseBuilderWords(lang).list;
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  if (!rows.length) return <Card><CardBody>{none}</CardBody></Card>;
  const words = q.trim().toLocaleLowerCase();
  const here = rows.filter((c) => inView(c, view));
  const found = words ? here.filter((c) => [c.title.en, c.title.es, c.summary?.en, c.summary?.es].some((x) => x?.toLocaleLowerCase().includes(words))) : here;
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const shown = Math.min(page, pages);
  const nothing = view === "drafts" ? [t.noDrafts, t.noDraftsText] : view === "retired" ? [t.noRetired, t.noRetiredText] : [t.noMatch, t.noMatchText];
  return (
    <>
      {edits && <ToDo rows={rows} lang={lang} Link={Link} />}
      <div className="flex flex-col gap-4">
        <ListToolbar
          start={
            builds && (
              <Tabs value={view} className="min-w-0 max-w-full flex-none">
                <TabsList aria-label={t.tabsLabel}>
                  {COURSE_VIEWS.map((v) => (
                    <TabsTab key={v} value={v} nativeButton={false} render={<Link href={v === "all" ? "/training" : `/training?view=${v}`} />} className="inline-flex items-center gap-1.5">
                      {t.tabs[v]}
                      <Badge size="sm" variant="soft" {...(v === view ? { color: "primary" as const } : {})}>
                        {rows.filter((c) => inView(c, v)).length}
                      </Badge>
                    </TabsTab>
                  ))}
                </TabsList>
              </Tabs>
            )
          }
        >
          <SearchInput
            aria-label={t.search}
            placeholder={t.search}
            value={q}
            onValueChange={(next) => {
              setQ(next);
              setPage(1);
            }}
            className="w-full sm:w-72"
          />
        </ListToolbar>
        {found.length ? (
          <CourseTable rows={found.slice((shown - 1) * PER_PAGE, shown * PER_PAGE)} columns={columns} lang={lang} Link={Link} builds={builds} edits={edits} notGiven={notGiven ?? t.notGiven} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<GraduationCap aria-hidden />} title={words ? t.noMatch : nothing[0]} description={words ? t.noMatchText : nothing[1]} />
            </CardBody>
          </Card>
        )}
        {pages > 1 && <Pagination page={shown} count={pages} onValueChange={setPage} color="primary" aria-label={t.pages} className="self-end" />}
      </div>
    </>
  );
}
