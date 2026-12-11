import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { RESTORE_TEST_EVERY_DAYS, WORKER_LATE_MINUTES, type PlatformHealth } from "@tendline/contracts";
import { AlertTriangle, CircleCheck } from "@tendline/ui/icons";
import { clock, plainDay } from "@/lib/format";
import { RestoreTestDialog } from "./restore-test-dialog";

/** One line of the Health box: a tick, or a warning that says what to do. */
function Line({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  const Icon = ok ? CircleCheck : AlertTriangle;
  return (
    <li className="flex items-start gap-2">
      <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${ok ? "text-success" : "text-warning"}`} />
      <span className="flex flex-col gap-0.5">{children}</span>
    </li>
  );
}

/**
 * TEN-11: is the platform working? The API answered (this page), the worker's
 * last pass, and the last backup restore test. Nothing about any agency.
 */
export async function Health({ health, today }: { health: PlatformHealth; today: string }) {
  const c = await clock();
  const run = health.workerFinishedAt;
  const test = health.lastRestoreTest;
  const hours = WORKER_LATE_MINUTES / 60;
  return (
    <Card>
      <CardBody className="gap-3">
        <Heading level={2} size={5}>Health</Heading>
        <ul className="flex flex-col gap-3 text-sm">
          <Line ok>The API and the database answer.</Line>
          {run && !health.workerLate ? (
            <Line ok>The worker finished a pass {c.ago(run).toLowerCase()}.</Line>
          ) : (
            <Line ok={false}>
              <span>{run ? `The worker has not finished a pass in over ${hours} hours. The last was ${c.at(run)}.` : "The worker has not finished a pass yet."}</span>
              <span className="text-secondary">Notices and their emails wait until it runs. Check the worker's logs in WizeLens.</span>
            </Line>
          )}
          {!test ? (
            <Line ok={false}>
              <span>No backup restore test is logged yet.</span>
              <span className="text-secondary">Run one each quarter, and log it here.</span>
            </Line>
          ) : !test.passed ? (
            <Line ok={false}>
              <span>The last backup restore test, {plainDay(test.testedOn)}, failed.</span>
              <span className="text-secondary">{test.note}</span>
              <span className="text-secondary">Fix the cause, test again and log it.</span>
            </Line>
          ) : health.restoreTestDue ? (
            <Line ok={false}>
              <span>The last backup restore test was {plainDay(test.testedOn)}, over {RESTORE_TEST_EVERY_DAYS} days ago.</span>
              <span className="text-secondary">One is due each quarter. Run one now.</span>
            </Line>
          ) : (
            <Line ok>
              <span>Last backup restore test: {plainDay(test.testedOn)}, passed.</span>
              <span className="text-secondary">Logged by {test.by}.</span>
            </Line>
          )}
        </ul>
        <div>
          <RestoreTestDialog today={today} />
        </div>
      </CardBody>
    </Card>
  );
}
