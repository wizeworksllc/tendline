import type { Metadata } from "next";
import { Alert, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { DATA_EXPORT_HISTORY, type DataExportRecord } from "@tendline/contracts";
import { Download, Files, FileText, Lock, Sheet } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { formatShortDay } from "@/lib/format";
import { clock } from "@/lib/visits";

export const metadata: Metadata = { title: "Data export" };

async function getHistory(): Promise<DataExportRecord[]> {
  const res = await api("/settings/data-export/history");
  if (!res.ok) throw new Error(`GET /settings/data-export/history failed with ${res.status}`);
  return (await res.json()) as DataExportRecord[];
}

const PARTS = [
  {
    icon: Sheet,
    title: "Every record",
    text: "One CSV file a table: clients, visits, session notes, authorizations, billing, payroll, staff, training and the audit log. Excel and any database can open them.",
  },
  { icon: Files, title: "Every file", text: "Client documents, referral files, expense receipts and training lesson videos." },
  { icon: FileText, title: "A README", text: "What each part is, and how the files link to the rows that name them." },
] as const;

/** PLAT-06: the Owner downloads everything the agency holds, in open formats, at any time. */
export default async function DataExportPage() {
  const history = await getHistory();
  return (
    <SettingsPage
      title="Data export"
      description="Download every record and file the agency holds, as one ZIP file. Keep your own copy, or take it to another system."
      actions={
        <a href="/settings/data-export/download" className="btn btn-primary" download>
          <Download aria-hidden className="size-4" />
          Download all data
        </a>
      }
    >
      <section aria-labelledby="holds" className="flex flex-col gap-3">
        <h2 id="holds">What the download holds</h2>
        <Card>
          <CardBody className="gap-5">
            <ul className="flex flex-col gap-4">
              {PARTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold">{title}</span>
                    <span className="text-secondary">{text}</span>
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-3">
                <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-secondary" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold">Left out</span>
                  <span className="text-secondary">
                    Card codes, because a copy could check in a visit without the card. Passwords and two-step sign-in secrets, which never leave sign-in.
                  </span>
                </div>
              </li>
            </ul>
            <Alert color="warning" variant="soft">
              <span>
                The file holds client health information. Keep it on an encrypted drive. Never email it or put it in a shared folder. A large agency&apos;s file can take a few minutes to download.
              </span>
            </Alert>
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="past" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="past">Past downloads</h2>
          <p className="text-secondary">The last {DATA_EXPORT_HISTORY} show here. Every download is also in the audit log.</p>
        </div>
        <Card>
          {history.length ? (
            <Table stack="sm">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Who</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={`${h.at.day}T${h.at.time}-${h.by ?? ""}`}>
                    <th scope="row" className="whitespace-nowrap font-normal tabular-nums">
                      {formatShortDay(h.at.day)}, {clock(h.at.time)}
                    </th>
                    <td data-label="Who">{h.by ?? "A former staff member"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <CardBody>
              <EmptyState size="sm" icon={<Download aria-hidden />} title="No downloads yet" description="When someone downloads all data, it shows here." />
            </CardBody>
          )}
        </Card>
      </section>
    </SettingsPage>
  );
}
