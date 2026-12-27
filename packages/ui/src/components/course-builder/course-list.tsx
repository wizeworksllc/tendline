"use client";

import type { ElementType, ReactNode } from "react";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { COURSE_STATUSES, COURSE_VIEWS, listSort, sortRows, type CourseStatus, type CourseView, type Localized } from "@tendline/contracts";
import { courseBuilderWords, indexToolbar, localize, type Lang } from "@tendline/i18n";
import { GraduationCap } from "../../icons";
import { PageAlerts } from "../alerts/alerts";
import type { makeListParts } from "../index-filters/list-parts";
import { IndexList, OpenCell, OpenHead } from "../index-filters/index-parts";
import { ListSearch, RowShown } from "../list-page/list-rows";
import type { SortColumn } from "../list-page/sort";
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
  /** How far they are, from 0 to 1, to sort by; null when nobody has it. */
  share: number | null;
  /** When it last changed, to sort by. */
  changed: string;
  /** The day it last changed, as the page writes it, and who changed it. */
  changedOn: string;
  changedBy: string;
  /** The app's own columns, in the order of `columns`. */
  more?: string[];
}

type ListParts = ReturnType<typeof makeListParts>;

const COURSE_SORTS = ["course", "status", "lessons", "length", "finished", "changed"] as const; // slop-ok: the columns of this one table
type CourseSort = (typeof COURSE_SORTS)[number];
const COURSE_SORT_START = "course";

function courseColumns(lang: Lang): Record<CourseSort, SortColumn<CourseSort>> {
  const w = courseBuilderWords(lang);
  return {
    course: { key: "course", label: w.course, holds: "text" },
    status: { key: "status", label: w.list.status, holds: "status" },
    lessons: { key: "lessons", label: w.list.lessons, holds: "number" },
    length: { key: "length", label: w.list.length, holds: "number" },
    finished: { key: "finished", label: w.list.finished, holds: "number" },
    changed: { key: "changed", label: w.list.changed, holds: "date" },
  };
}

/** D-139: All hides nothing, so it has the retired ones too. */
const inView = (c: CourseListRow, view: CourseView) => view === "all" || c.status === (view === "retired" ? "retired" : "draft");
/** A course nobody has yet opens on its builder, for someone who may write it; any other on its own page. */
const open = (c: CourseListRow, edits: boolean) => (edits && c.status === "draft" ? editHref(c.id) : courseHref(c.id));

/** What is waiting for someone: a draft to finish, or saved changes nobody sees. */
function ToDo({ rows, lang }: { rows: CourseListRow[]; lang: Lang }) {
  const t = courseBuilderWords(lang).list;
  const waiting = rows.filter((c) => c.status === "draft" || c.status === "changed");
  return (
    <PageAlerts
      name="training"
      groups={[
        {
          key: "courses",
          tone: "warning",
          ids: waiting.map((c) => `${c.id}:${c.status}`),
          items: waiting.map((c) => ({
            id: c.id,
            title: localize(c.title, lang),
            text: c.status === "changed" ? t.waiting(c.changedOn) : t.draftLeft(c.unfinished),
            act: { label: c.status === "changed" ? t.review : c.unfinished ? t.finish : t.publish, href: editHref(c.id) },
          })),
        },
      ]}
    />
  );
}

function CourseTable({ rows, columns, lang, Link, SortHead, builds, edits, notGiven }: { rows: CourseListRow[]; columns: string[]; lang: Lang; Link: ElementType; SortHead: ListParts["SortHead"]; builds: boolean; edits: boolean; notGiven: string }) {
  const w = courseBuilderWords(lang);
  const t = w.list;
  // An app with its own columns has no room for the size too; the course's page says it.
  const size = !columns.length;
  const sorts = courseColumns(lang);
  const head = (key: CourseSort, className?: string) => <SortHead column={sorts[key]} start={COURSE_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.training}</caption>
        <thead>
          <tr>
            {head("course")}
            {builds && head("status")}
            {columns.map((c) => (
              <th key={c} scope="col" className="hidden @4xl:table-cell">{c}</th>
            ))}
            {size && head("lessons", "hidden text-end @3xl:table-cell")}
            {size && head("length", "hidden text-end @3xl:table-cell")}
            {head("finished", "text-end")}
            {head("changed", "hidden @3xl:table-cell")}
            <OpenHead label={indexToolbar[lang].open} />
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <RowShown key={c.id} id={c.id}>
            <tr className="row-link-host">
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
              <OpenCell />
            </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/**
 * LMS-05 (D-118), D-159: the Training list, in the office and in the console: what is waiting in the pill, then the
 * index page's search bar and table, a page at a time. Someone who may not build courses gets the live ones, with no
 * states. An operator who may only look sees every course (`builds`) with nothing to do (`edits` off).
 * parts: the app's own list parts. sort: the address's.
 */
export function CourseList({ rows, view, sort, parts, builds, edits = builds, lang, linkAs: Link, columns = [], notGiven, none }: { rows: CourseListRow[]; view: CourseView; sort: string | undefined; parts: ListParts; builds: boolean; edits?: boolean; /** Shown when nobody has a course. */ notGiven?: string; lang: Lang; linkAs: ElementType; columns?: string[]; /** Shown when there is no course at all. */ none: ReactNode }) {
  const w = courseBuilderWords(lang);
  const t = w.list;
  if (!rows.length) return <Card><CardBody>{none}</CardBody></Card>;
  const { IndexFilters, ListRows } = parts;
  const sorts = courseColumns(lang);
  const found = sortRows(rows.filter((c) => inView(c, view)), listSort(sort, COURSE_SORTS, COURSE_SORT_START), {
    course: (c) => localize(c.title, lang),
    status: (c) => COURSE_STATUSES.indexOf(c.status),
    lessons: (c) => c.lessons,
    length: (c) => c.minutes,
    finished: (c) => c.share,
    changed: (c) => c.changed,
  });
  const [title, text] = view === "drafts" ? [t.noDrafts, t.noDraftsText] : view === "retired" ? [t.noRetired, t.noRetiredText] : [t.noMatch, t.noMatchText];
  const nothing = (head: string, line: string) => (
    <Card>
      <CardBody>
        <EmptyState icon={<GraduationCap aria-hidden />} title={head} description={line} />
      </CardBody>
    </Card>
  );
  return (
    <ListSearch>
      {edits && <ToDo rows={rows} lang={lang} />}
      <IndexList
        toolbar={
          <IndexFilters
            find="findCourse"
            filters={builds ? [{ key: "view", label: t.status, icon: "status", start: "all", options: COURSE_VIEWS.map((v) => ({ value: v, label: t.tabs[v], count: rows.filter((c) => inView(c, v)).length })) }] : []}
            sorts={{ columns: Object.values(sorts).filter((c) => (builds || c.key !== "status") && (!columns.length || (c.key !== "lessons" && c.key !== "length"))), start: COURSE_SORT_START }}
          />
        }
      >
        {found.length ? (
          <ListRows rows={found.map((c) => ({ id: c.id, text: [c.title.en, c.title.es, c.summary?.en, c.summary?.es].filter(Boolean).join(" ") }))} empty={nothing(t.noMatch, t.noMatchText)}>
            <CourseTable rows={found} columns={columns} lang={lang} Link={Link} SortHead={parts.SortHead} builds={builds} edits={edits} notGiven={notGiven ?? t.notGiven} />
          </ListRows>
        ) : (
          nothing(title, text)
        )}
      </IndexList>
    </ListSearch>
  );
}
