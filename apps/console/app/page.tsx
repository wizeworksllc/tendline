import type { Metadata } from "next";
import { Suspense, cache } from "react";
import { Skeleton } from "@wizeworks/silicaui-react";
import { RESTORE_TEST_EVERY_DAYS, type BreakGlassPage, type PlatformHealth, type TenantList, type WalkthroughList } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { AlertTriangle, Building2, CircleCheck, ClipboardCheck, ShieldCheck, UserPlus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { HomeNumber, HomePanel, HomePanelLoading, HomePanels, HomeRow, HomeRows, HomeTodo, PANEL_ROWS, PanelEmpty, TODO_ICON, TODO_ROWS, TodoLink, type TodoItem } from "@/components/home-parts";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, longDay, num, plainDay, readerToday } from "@/lib/format";
import { byLastActivity, consoleJobs, inSentence, jobsHref } from "@/lib/home";
import { openRequests, openRequestsLine } from "@/lib/requests";
import { tenantState } from "@/lib/tenant-state";
import { NewTenantDialog } from "./tenants/new-tenant";

const w = consoleWords.home;

export const metadata: Metadata = { title: w.title };

/** Each call once per request, so To do and the panels share one answer; React renders the parts side by side, so each waits only for its own. */
async function must<T>(path: string): Promise<T> {
  const page = await getJson<T>(path);
  if (!page) throw new Error(`GET ${path} returned nothing`);
  return page;
}
const tenantsPage = cache(() => must<TenantList>("/platform/tenants"));
const breakGlassPage = cache(() => must<BreakGlassPage>("/platform/break-glass"));
const walkthroughsPage = cache(() => must<WalkthroughList>("/platform/walkthroughs"));
const healthPage = cache(() => must<PlatformHealth>("/platform/health"));

/**
 * D-132: the console's home. The title and one line (today, and how many tenants are live), To do (what needs
 * an operator now), four numbers that open their lists, then the panels: support access running, the
 * tenants used last, the latest walkthrough requests and the platform's health. Counts only: no client data.
 */
export default async function ConsoleHome() {
  const [tenants, me, today] = await Promise.all([tenantsPage(), currentOperator(), readerToday()]);
  const isAdmin = me?.roles.includes("platform_admin") ?? false;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={w.title} description={w.line(longDay(today), tenants.live)} actions={isAdmin && <NewTenantDialog />} />

      <Suspense fallback={<TodoBars />}>
        <TodoAndNumbers tenants={tenants} />
      </Suspense>

      <HomePanels>
        <Suspense fallback={<HomePanelLoading label={w.loading} />}>
          <RunningPanel />
        </Suspense>
        <TenantsPanel tenants={tenants} />
        <Suspense fallback={<HomePanelLoading label={w.loading} />}>
          <WalkthroughsPanel />
        </Suspense>
        <Suspense fallback={<HomePanelLoading label={w.loading} />}>
          <HealthPanel />
        </Suspense>
      </HomePanels>
    </div>
  );
}

async function TodoAndNumbers({ tenants }: { tenants: TenantList }) {
  const [breakGlass, walkthroughs, health, me, c] = await Promise.all([breakGlassPage(), walkthroughsPage(), healthPage(), currentOperator(), clock()]);
  const jobs = consoleJobs({ me, breakGlass, health, walkthroughs, tenants, ago: c.ago, day: plainDay });
  const items: TodoItem[] = jobs.map((j) => ({
    id: j.id,
    what: j.what,
    why: j.why,
    tone: j.tone,
    icon: TODO_ICON[j.tone],
    action: <TodoLink href={j.href}>{j.button}</TodoLink>,
  }));
  const open = openRequests(breakGlass);
  return (
    <>
      <HomeTodo items={items} total={items.length} allHref={jobsHref(jobs, TODO_ROWS)} words={w.parts} />
      <StatStrip>
        <HomeNumber href="/tenants" title={w.live} value={num(tenants.live)} />
        <HomeNumber href="/tenants" title={w.settingUp} value={num(tenants.settingUp)} />
        <HomeNumber href="/walkthroughs" title={w.unanswered} value={num(walkthroughs.waiting)} desc={w.unansweredDesc} />
        <HomeNumber href="/break-glass" title={w.openBreakGlass} value={num(open.total)} desc={openRequestsLine(open)} />
      </StatStrip>
    </>
  );
}

const seeAll = (n: number, href: string) => (n > PANEL_ROWS ? { href, label: w.parts.seeAll(n) } : null);

/** TEN-10: support access running in an agency now, who is in and how long is left. */
async function RunningPanel() {
  const [page, c] = await Promise.all([breakGlassPage(), clock()]);
  const running = page.open.filter((r) => r.state === "running");
  return (
    <HomePanel title={w.running} icon={<ShieldCheck />} count={running.length} all={seeAll(running.length, "/break-glass")}>
      {running.length === 0 ? (
        <PanelEmpty>{w.runningNone}</PanelEmpty>
      ) : (
        <HomeRows>
          {running.slice(0, PANEL_ROWS).map((r) => (
            <HomeRow
              key={r.id}
              href="/break-glass"
              title={w.runningRow(r.tenant.name, consoleWords.access[r.access ?? "read"])}
              line={w.runningLine(r.requestedBy.name, r.endsAt ? c.left(r.endsAt) : consoleWords.requestState.running)}
            />
          ))}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/** TEN-06: the agencies people used last, with their state, staff and last sign-in. Never a client's name. */
async function TenantsPanel({ tenants }: { tenants: TenantList }) {
  const c = await clock();
  const rows = byLastActivity(tenants.items).slice(0, PANEL_ROWS);
  return (
    <HomePanel title={w.tenants} icon={<Building2 />} all={seeAll(tenants.items.length, "/tenants")}>
      {rows.length === 0 ? (
        <PanelEmpty>{w.tenantsNone}</PanelEmpty>
      ) : (
        <HomeRows>
          {rows.map((x) => {
            const s = tenantState(x.status);
            return (
              <HomeRow
                key={x.id}
                href={`/tenants/${x.slug}`}
                title={x.name}
                line={w.tenantLine(s.text, x.activeStaff, x.lastActivity ? c.ago(x.lastActivity) : w.noSignIns)}
              />
            );
          })}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/** MKT-07: the latest walkthrough requests from tendline.app, answered or not. Contact names only. */
async function WalkthroughsPanel() {
  const [page, c] = await Promise.all([walkthroughsPage(), clock()]);
  return (
    <HomePanel title={w.walkthroughs} icon={<UserPlus />} count={page.waiting} all={seeAll(page.items.length, "/walkthroughs")}>
      {page.items.length === 0 ? (
        <PanelEmpty>{w.walkthroughsNone}</PanelEmpty>
      ) : (
        <HomeRows>
          {page.items.slice(0, PANEL_ROWS).map((x) => (
            <HomeRow
              key={x.id}
              title={x.agency}
              line={`${x.name} · ${c.ago(x.receivedAt)}`}
              end={x.answered ? <StateLabel text={w.answered} tone="ok" /> : <StateLabel text={w.notAnswered} tone="warning" />}
            />
          ))}
        </HomeRows>
      )}
    </HomePanel>
  );
}

/** TEN-11: is the platform working? The API answered (this page), the worker's last pass, the last restore test. */
async function HealthPanel() {
  const [health, c] = await Promise.all([healthPage(), clock()]);
  const test = health.lastRestoreTest;
  const ok = <CircleCheck aria-hidden className="size-4.5 shrink-0 text-success" />;
  const bad = <AlertTriangle aria-hidden className="size-4.5 shrink-0 text-warning" />;
  const workerOk = !!health.workerFinishedAt && !health.workerLate;
  return (
    <HomePanel title={w.health} icon={<ClipboardCheck />} all={{ href: "/usage", label: w.healthAll }}>
      <HomeRows>
        <HomeRow lead={ok} title={w.apiOk} />
        <HomeRow lead={workerOk ? ok : bad} title={workerOk ? w.workerOk(inSentence(c.ago(health.workerFinishedAt!))) : health.workerFinishedAt ? w.workerLate : w.workerNever} />
        <HomeRow
          lead={health.restoreTestDue ? bad : ok}
          title={!health.restoreTestDue && test ? w.restoreOk(plainDay(test.testedOn)) : w.restoreDue}
          line={!health.restoreTestDue ? undefined : !test ? w.restoreNone : !test.passed ? w.restoreFailed(plainDay(test.testedOn)) : w.restoreOld(plainDay(test.testedOn), RESTORE_TEST_EVERY_DAYS)}
        />
      </HomeRows>
    </HomePanel>
  );
}

/** Grey bars the size of To do and the numbers. */
function TodoBars() {
  return (
    <div className="flex flex-col gap-page">
      <HomePanelLoading label={w.loading} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
      </div>
    </div>
  );
}

