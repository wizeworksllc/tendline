import Link from "next/link";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { CredentialsReport } from "@tendline/contracts";
import { IdCard } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { credentialState } from "@/lib/staff";
import { getWords } from "@/lib/lang";
import { formatShortDay } from "@/lib/format";
import { percent, reportHref } from "@/lib/reports";
import { ReportHeader } from "../report-header";

/** STAFF-02: each required credential across active staff, and the people behind each number. */
export function CredentialsView({ r, query }: { r: CredentialsReport; query: Record<string, string> }) {
  const typeHref = (id: string) => reportHref("credentials", { type: id });
  const gaps = r.rows.reduce((s, x) => s + x.expired + x.missing, 0);
  return (
    <>
      <ReportHeader
        name="credentials"
        about={`Credentials the roles of active staff require, as of ${formatShortDay(r.today)}. ${gaps ? `${gaps} are expired or missing.` : "None are expired or missing."}`}
        exportQuery={query}
      />

      {r.type && (
        <Breadcrumb>
          <li><Link href={reportHref("credentials")}>All credentials</Link></li>
          <li><span aria-current="page">{r.type.name}</span></li>
        </Breadcrumb>
      )}

      {r.rows.length ? (
        <Card className="@container">
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Credential</th>
                <th scope="col" className="text-end">Required of</th>
                <th scope="col" className="text-end">Current</th>
                <th scope="col" className="text-end">Expiring</th>
                <th scope="col" className="text-end">Expired</th>
                <th scope="col" className="text-end">Missing</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.type.id} aria-current={x.type.id === r.type?.id ? "true" : undefined} className={x.type.id === r.type?.id ? "bg-base-200" : undefined}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={typeHref(x.type.id)} className="link link-hover font-semibold">{x.type.name}</Link>
                      {!x.type.expires && <span className="text-sm text-secondary">Does not expire</span>}
                    </span>
                  </th>
                  <td data-label="Required of" className="text-end tabular-nums">{x.required} {x.required === 1 ? "person" : "people"}</td>
                  <td data-label="Current" className="text-end tabular-nums">{percent(x.current, x.required)}</td>
                  <td data-label="Expiring" className={`text-end tabular-nums ${x.expiring ? "font-semibold" : ""}`}>{x.expiring}</td>
                  <td data-label="Expired" className={`text-end tabular-nums ${x.expired ? "font-semibold text-error" : ""}`}>{x.expired}</td>
                  <td data-label="Missing" className={`text-end tabular-nums ${x.missing ? "font-semibold text-error" : ""}`}>{x.missing}</td>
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
              title="No credentials are required yet"
              description="Mark which roles need each credential in Settings, and this report fills in."
            />
          </CardBody>
        </Card>
      )}
      <p className="-mt-2 text-sm text-secondary">Expiring means it ends within 30 days. Open a credential to see who holds it.</p>

      {r.type && (
        <Card className="@container">
          <CardBody className="pb-0">
            <Heading level={3} size={5}>{r.type.name} ({r.people.length})</Heading>
          </CardBody>
          <Table stack="lg">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">State</th>
                <th scope="col">Expires</th>
              </tr>
            </thead>
            <tbody>
              {r.people.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/staff/${p.id}`} className="link link-hover font-semibold">{p.name}</Link>
                      <span className="text-sm text-secondary">{p.title}</span>
                    </span>
                  </th>
                  <td data-label="State"><State state={p.state} expiresOn={p.expiresOn} today={r.today} /></td>
                  <td data-label="Expires" className="tabular-nums">{p.expiresOn ? formatShortDay(p.expiresOn) : "–"}</td>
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
  const s = credentialState(state, days, lang);
  return <StateLabel text={s.text} tone={s.tone} />;
}
