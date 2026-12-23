import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { PlatformRelease, PlatformReleases, ReleaseNote, TenantList } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { ChevronRight, Megaphone } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ChangeKind } from "@tendline/ui/whats-new";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, num, plainDay } from "@/lib/format";
import { SendNotes } from "./send-notes";

const w = consoleWords.releases;
const role = terms("en").staffRole;

export const metadata: Metadata = { title: w.title };

const REPOSITORY = "https://github.com/wizeworksllc/tkinnovators";
/** The release in the address; the changes with no number yet are "next". */
const keyOf = (r: PlatformRelease) => r.version ?? "next";

/** Who sees a change: the roles in the office app, consultants, families, or only operators. */
function whoSees({ apps }: ReleaseNote): string {
  const { staff, field, portal } = apps;
  const who = [
    staff && (staff.roles?.map((r) => role[r]).join(", ") ?? w.allStaff),
    // "All staff" already holds the consultants.
    field && !(staff && !staff.roles) && w.consultants,
    portal && w.families,
  ].filter(Boolean);
  return who.join(", ") || w.onlyUs;
}

/**
 * REL-17 (D-115): every version, what changed in it and where it runs, then the
 * open one's changes under the table (D-25). The words live beside the code, so
 * nothing here is edited; the notes can be emailed to an agency (REL-06).
 */
export default async function ReleasesPage({ searchParams }: { searchParams: Promise<{ release?: string }> }) {
  const [{ release }, page, tenants, operator, time] = await Promise.all([
    searchParams,
    getJson<PlatformReleases>("/platform/releases"),
    getJson<TenantList>("/platform/tenants"),
    currentOperator(),
    clock(),
  ]);
  if (!page || !tenants) throw new Error("GET /platform/releases returned nothing");
  const open = page.items.find((r) => keyOf(r) === release) ?? page.items[0];
  const environment = w.environment[page.environment ?? "local"];
  const runs = (r: PlatformRelease) => (r.running ? <StateLabel text={environment} tone={page.environment === "prod" ? "ok" : "muted"} /> : <StateLabel text={w.replaced} tone="muted" />);

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={w.title} description={w.lede} />
      {open ? (
        <>
          <Card className="@container overflow-hidden">
            <Table size="sm" stack="xl">
              <caption className="sr-only">{w.title}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.column.release}</th>
                  <th scope="col" className="hidden @xl:table-cell">{w.column.runs}</th>
                  <th scope="col" className="hidden text-end @xl:table-cell">{w.column.changes}</th>
                  <th scope="col" className="hidden @xl:table-cell">{w.column.released}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{w.column.sent}</th>
                  <th scope="col" className="hidden @xl:table-cell"><span className="sr-only">{w.open}</span></th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((r) => {
                  const released = r.date ? plainDay(r.date) : w.notYet;
                  const sent = r.sent[0] ? time.day(r.sent[0].at) : w.notSent;
                  return (
                    <tr key={keyOf(r)} aria-current={r === open ? "true" : undefined} className={`row-link-host ${r === open ? "bg-primary/8" : ""}`}>
                      <th scope="row" className="font-normal">
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex items-center justify-between gap-2">
                            <Link href={`/releases?release=${keyOf(r)}`} scroll={false} className="link link-hover row-link font-semibold">{r.version ?? w.next}</Link>
                            <span className="flex-none @xl:hidden">{runs(r)}</span>
                          </span>
                          {!r.version && <span className="text-sm text-secondary">{w.nextHint}</span>}
                          <span className="text-sm text-secondary @xl:hidden">{[w.changesCount(r.notes.length), r.date ? released : null].filter(Boolean).join(" · ")}</span>
                        </span>
                      </th>
                      <td className="hidden @xl:table-cell">{runs(r)}</td>
                      <td className="hidden text-end tabular-nums @xl:table-cell">{num(r.notes.length)}</td>
                      <td className="hidden whitespace-nowrap @xl:table-cell">{released}</td>
                      <td className="hidden whitespace-nowrap @3xl:table-cell">{sent}</td>
                      <td className="hidden text-end @xl:table-cell"><ChevronRight aria-hidden className="inline size-4 text-secondary" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>

          <Changes
            release={open}
            sentLine={open.sent[0] ? w.notesWent(open.sent[0].tenant.name, time.day(open.sent[0].at)) : w.notesNotSent}
            action={
              open.version && operator?.roles.includes("platform_admin") ? (
                <SendNotes
                  key={open.version}
                  version={open.version}
                  again={open.sent.length > 0}
                  agencies={tenants.items
                    .filter((t) => t.status !== "closed")
                    .map((t) => ({ id: t.id, name: t.name, email: page.items.flatMap((r) => r.sent).sort((a, b) => b.at.localeCompare(a.at)).find((s) => s.tenant.id === t.id)?.email ?? "" }))}
                />
              ) : null
            }
          />
          <p className="text-sm text-secondary">{w.source}</p>
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Megaphone aria-hidden />} title={w.noneTitle} description={w.noneText} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}

/** One release's changes, with what only operators need: who sees each, the requirement and the pull request. */
function Changes({ release, sentLine, action }: { release: PlatformRelease; sentLine: string; action: React.ReactNode }) {
  const { version, notes } = release;
  return (
    <Card className="card-table @container overflow-hidden">
      <CardBody className="flex-row flex-wrap items-start justify-between gap-x-4 gap-y-3 pb-0">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading level={2} size={5} id="release-changes">{version ? w.changesIn(version) : w.changesNext}</Heading>
          <p className="text-sm text-secondary">{version ? sentLine : w.changesNextText}</p>
        </div>
        {action}
      </CardBody>
      <Table size="sm" stack="xl" aria-labelledby="release-changes">
        <thead>
          <tr>
            <th scope="col">{w.change.change}</th>
            <th scope="col" className="hidden @xl:table-cell">{w.change.kind}</th>
            <th scope="col" className="hidden @3xl:table-cell">{w.change.who}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.change.website}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.change.requirement}</th>
            <th scope="col" className="hidden @xl:table-cell">{w.change.code}</th>
          </tr>
        </thead>
        <tbody>
          {notes.map((n) => {
            const kind = <ChangeKind kind={n.kind} text={w.kind[n.kind]} />;
            const who = whoSees(n);
            const code = n.pull ? <a href={`${REPOSITORY}/pull/${n.pull}`} className="link tabular-nums">#{n.pull}</a> : <span className="text-secondary">{w.noPull}</span>;
            return (
              <tr key={n.id}>
                <th scope="row" className="font-normal">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{n.en.title}</span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm @xl:hidden">{kind}{code}</span>
                    <span className="text-sm text-secondary @3xl:hidden">{who}</span>
                    <span className="font-mono text-sm text-secondary @4xl:hidden">{n.requirements.join(", ")}</span>
                  </span>
                </th>
                <td className="hidden @xl:table-cell">{kind}</td>
                <td className="hidden text-sm @3xl:table-cell">{who}</td>
                <td className="hidden text-sm @4xl:table-cell">{n.website ? w.yes : w.no}</td>
                <td className="hidden font-mono text-sm @4xl:table-cell">{n.requirements.join(", ")}</td>
                <td className="hidden @xl:table-cell">{code}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
