import type { Metadata } from "next";
import { Alert, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { DATA_EXPORT_HISTORY, type DataExportRecord } from "@tendline/contracts";
import { Download, Files, FileText, Lock, Sheet } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["data-export"].label };
}

async function getHistory(): Promise<DataExportRecord[]> {
  const res = await api("/settings/data-export/history");
  if (!res.ok) throw new Error(`GET /settings/data-export/history failed with ${res.status}`);
  return (await res.json()) as DataExportRecord[];
}

/** PLAT-06: the Owner downloads everything the agency holds, in open formats, at any time. */
export default async function DataExportPage() {
  const [history, { t, f }] = await Promise.all([getHistory(), getWords()]);
  const s = t.settings;
  const w = s.dataExport;
  const parts = [
    { icon: Sheet, title: w.records, text: w.recordsText },
    { icon: Files, title: w.files, text: w.filesText },
    { icon: FileText, title: w.readme, text: w.readmeText },
  ];
  return (
    <SettingsPage
      title={t.shared.settingsNav.pages["data-export"].label}
      description={w.lede}
      actions={
        <a href="/settings/data-export/download" className="btn btn-primary" download>
          <Download aria-hidden className="size-4" />
          {w.download}
        </a>
      }
    >
      <section aria-labelledby="holds" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="holds">{w.holds}</Heading>
        <Card>
          <CardBody className="gap-5">
            <ul className="flex flex-col gap-4">
              {parts.map(({ icon: Icon, title, text }) => (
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
                  <span className="font-semibold">{w.leftOut}</span>
                  <span className="text-secondary">{w.leftOutText}</span>
                </div>
              </li>
            </ul>
            <Alert color="warning" variant="soft">
              <span>{w.warning}</span>
            </Alert>
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="past" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={5} id="past">{w.past}</Heading>
          <p className="text-secondary">{w.pastText(DATA_EXPORT_HISTORY)}</p>
        </div>
        <Card>
          {history.length ? (
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{s.when}</th>
                  <th scope="col">{s.who}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={`${h.at.day}T${h.at.time}-${h.by ?? ""}`}>
                    <th scope="row" className="whitespace-nowrap font-normal tabular-nums">
                      {f.dateShort(h.at.day)}, {f.clock(h.at.time)}
                    </th>
                    <td data-label={s.who}>{h.by ?? w.former}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <CardBody>
              <EmptyState size="sm" icon={<Download aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          )}
        </Card>
      </section>
    </SettingsPage>
  );
}
