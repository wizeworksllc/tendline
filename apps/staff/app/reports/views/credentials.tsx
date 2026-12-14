import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { CredentialsReport } from "@tendline/contracts";
import { IdCard } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { credentialState, credentialWhen } from "@/lib/staff";
import { getWords } from "@/lib/lang";
import { percent, reportHref } from "@/lib/reports";
import { ReportHeader } from "../report-header";

/** STAFF-02: each required credential across active staff, and the people behind each number. */
export async function CredentialsView({ r, query }: { r: CredentialsReport; query: Record<string, string> }) {
  const { t, f } = await getWords();
  const w = t.office.reports.credentials;
  const typeHref = (id: string) => reportHref("credentials", { type: id });
  const gaps = r.rows.reduce((s, x) => s + x.expired + x.missing, 0);
  return (
    <>
      <ReportHeader
        name="credentials"
        about={w.about(f.dateShort(r.today), gaps)}
        exportQuery={query}
      />

      {r.type && (
        <Breadcrumb>
          <li><Link href={reportHref("credentials")}>{w.all}</Link></li>
          <li><span aria-current="page">{r.type.name}</span></li>
        </Breadcrumb>
      )}

      {r.rows.length ? (
        <Card className="@container">
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{w.credential}</th>
                <th scope="col" className="text-end">{w.requiredOf}</th>
                <th scope="col" className="text-end">{w.current}</th>
                <th scope="col" className="text-end">{w.expiring}</th>
                <th scope="col" className="text-end">{w.expired}</th>
                <th scope="col" className="text-end">{w.missing}</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.type.id} aria-current={x.type.id === r.type?.id ? "true" : undefined} className={`row-link-host ${x.type.id === r.type?.id ? "bg-base-200" : ""}`}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={typeHref(x.type.id)} className="link link-hover font-semibold row-link">{x.type.name}</Link>
                      {!x.type.expires && <span className="text-sm text-secondary">{w.noExpiry}</span>}
                    </span>
                  </th>
                  <td data-label={w.requiredOf} className="text-end whitespace-nowrap tabular-nums">{w.people(x.required)}</td>
                  <td data-label={w.current} className="text-end tabular-nums">{percent(x.current, x.required)}</td>
                  <td data-label={w.expiring} className={`text-end tabular-nums ${x.expiring ? "font-semibold" : ""}`}>{x.expiring}</td>
                  <td data-label={w.expired} className={`text-end tabular-nums ${x.expired ? "font-semibold text-error" : ""}`}>{x.expired}</td>
                  <td data-label={w.missing} className={`text-end tabular-nums ${x.missing ? "font-semibold text-error" : ""}`}>{x.missing}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<IdCard aria-hidden />}
              title={w.emptyTitle}
              description={w.emptyText}
            />
          </CardBody>
        </Card>
      )}
      <p className="-mt-2 text-sm text-secondary">{w.note}</p>

      {r.type && (
        <Card className="card-table @container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{r.type.name} ({r.people.length})</Heading>
          </CardBody>
          <Table size="sm" stack="lg">
            <thead>
              <tr>
                <th scope="col">{w.person}</th>
                <th scope="col">{w.state}</th>
                <th scope="col">{w.expires}</th>
              </tr>
            </thead>
            <tbody>
              {r.people.map((p) => (
                <tr key={p.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/staff/${p.id}`} className="link link-hover font-semibold whitespace-nowrap row-link">{p.name}</Link>
                      <span className="text-sm text-secondary">{p.title}</span>
                    </span>
                  </th>
                  <td data-label={w.state}><State state={p.state} expiresOn={p.expiresOn} today={r.today} /></td>
                  <td data-label={w.expires} className="tabular-nums">{p.expiresOn ? f.dateShort(p.expiresOn) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}

async function State({ state, expiresOn, today }: { state: CredentialsReport["people"][number]["state"]; expiresOn: string | null; today: string }) {
  const { lang } = await getWords();
  const days = expiresOn ? Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
  const s = credentialState(state, lang);
  const when = credentialWhen(state, days, lang);
  // D-62: a one-word badge, with when on the line under it.
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StateLabel text={s.text} tone={s.tone} />
      {when && <span className="text-sm text-secondary">{when}</span>}
    </span>
  );
}
