// D-132: what the console's home puts in To do, worked out apart from the page so it can be tested.
import { RESTORE_TEST_EVERY_DAYS, WORKER_LATE_MINUTES, type BreakGlassPage, type PlatformHealth, type TenantList, type WalkthroughList } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";

const w = consoleWords.home;

/** "2 hours ago" and "just now" read inside a sentence; an older moment is a day: "on Mar 2, 2027". */
export const inSentence = (ago: string) => (/ ago$|^Just now$/.test(ago) ? ago.toLowerCase() : `on ${ago}`);

/** One job in To do: what, why, where its one button goes, and the list it belongs to. */
export interface ConsoleJob {
  id: string;
  tone: "waiting" | "warning" | "error";
  kind: "approve" | "health" | "answer" | "setUp";
  what: string;
  why: string;
  href: string;
  button: string;
  /** The list that holds every job of this kind, for "See all N". */
  list: string;
}

export interface JobInput {
  /** The reader; a platform admin decides another operator's request (TEN-10). */
  me: { id: string; roles: readonly string[] } | null;
  breakGlass: Pick<BreakGlassPage, "open">;
  health: PlatformHealth;
  walkthroughs: WalkthroughList;
  tenants: TenantList;
  /** "3 hours ago" and "Mar 2, 2027", on the reader's clock. */
  ago: (iso: string) => string;
  day: (ymd: string) => string;
}

/**
 * TEN-10, TEN-11, MKT-07, TEN-07: To do, in this order. For a platform admin, requests another operator made
 * that wait for a second operator (never the reader's own: they cannot approve it), the platform's health when it needs
 * someone, walkthrough requests nobody answered, then agencies still setting up.
 */
export function consoleJobs({ me, breakGlass, health, walkthroughs, tenants, ago, day }: JobInput): ConsoleJob[] {
  const decides = me?.roles.includes("platform_admin") ?? false;
  const approve = breakGlass.open
    .filter((r) => decides && r.state === "waiting" && r.requestedBy.id !== me?.id)
    .map<ConsoleJob>((r) => ({
      id: `request-${r.id}`,
      tone: "warning",
      kind: "approve",
      what: w.approve(consoleWords.requestKind[r.kind], r.tenant.name),
      why: w.approveWhy(r.requestedBy.name, inSentence(ago(r.requestedAt)), r.reason),
      href: "/break-glass",
      button: w.review,
      list: "/break-glass",
    }));

  const healthJobs: ConsoleJob[] = [];
  if (!health.workerFinishedAt || health.workerLate) {
    healthJobs.push({
      id: "worker",
      tone: "error",
      kind: "health",
      what: health.workerFinishedAt ? w.workerLate : w.workerNever,
      why: w.workerLateWhy(WORKER_LATE_MINUTES / 60),
      href: "/usage",
      button: w.open,
      list: "/usage",
    });
  }
  if (health.restoreTestDue) {
    const test = health.lastRestoreTest;
    healthJobs.push({
      id: "restore-test",
      tone: test && !test.passed ? "error" : "warning",
      kind: "health",
      what: w.restoreDue,
      why: !test ? w.restoreNone : !test.passed ? w.restoreFailed(day(test.testedOn)) : w.restoreOld(day(test.testedOn), RESTORE_TEST_EVERY_DAYS),
      href: "/usage",
      button: w.open,
      list: "/usage",
    });
  }

  const answer = walkthroughs.items
    .filter((x) => !x.answered)
    .map<ConsoleJob>((x) => ({
      id: `walkthrough-${x.id}`,
      tone: "waiting",
      kind: "answer",
      what: w.answer(x.name, x.agency),
      why: w.answerWhy(inSentence(ago(x.receivedAt))),
      href: "/walkthroughs",
      button: w.answerButton,
      list: "/walkthroughs",
    }));

  const setUp = tenants.items
    .filter((x) => x.status === "onboarding")
    .map<ConsoleJob>((x) => ({
      id: `tenant-${x.id}`,
      tone: "waiting",
      kind: "setUp",
      what: w.setUp(x.name),
      why: w.setUpWhy(x.host),
      href: `/tenants/${x.slug}`,
      button: w.open,
      list: "/tenants",
    }));

  return [...approve, ...healthJobs, ...answer, ...setUp];
}

/** Where "See all N" under To do goes: the list of the first job that did not fit. */
export const jobsHref = (jobs: ConsoleJob[], shown: number) => jobs[shown]?.list;

/** The Tenants panel: the agencies people used last, first. One that nobody signed in to yet goes last. */
export const byLastActivity = <T extends { lastActivity: string | null; name: string }>(rows: T[]) =>
  [...rows].sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? "") || a.name.localeCompare(b.name));
