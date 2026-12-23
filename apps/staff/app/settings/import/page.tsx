import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Table } from "@wizeworks/silicaui-react";
import {
  CLIENT_SERVICES,
  CLIENT_STATUSES,
  CONTACT_METHODS,
  CONTACT_RELATIONSHIPS,
  IMPORT_COLUMNS,
  IMPORT_KINDS,
  IMPORT_REQUIRED,
  LANGUAGES,
  PRIVATE_PAY_UNITS,
  STAFF_ROLES,
  type ImportColumn,
  type ImportKind,
} from "@tendline/contracts";
import { Download } from "@tendline/ui/icons";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { ImportPanel } from "./import-panel";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.import.label };
}

/**
 * PLAT-13 (D-73): Owner and Operations bring in what they kept in spreadsheets.
 * One tab per kind: its columns, its template, and the file checked row by row.
 */
export default async function ImportPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const [{ t, terms }, can] = await Promise.all([getWords(), rights()]);
  if (!can.dataImport) notFound();
  const asked = (await searchParams).kind;
  const kind: ImportKind = IMPORT_KINDS.find((k) => k === asked) ?? "clients";
  const w = t.dataImport;
  const page = t.shared.settingsNav.pages.import;
  const required: readonly string[] = IMPORT_REQUIRED[kind];
  const href = (k: ImportKind) => (k === "clients" ? "/settings/import" : `/settings/import?kind=${k}`);

  // The codes a column takes, each with its words, so the spreadsheet can be filled without guessing.
  const codes: Partial<Record<ImportColumn, [string, string][]>> = {
    services: CLIENT_SERVICES.map((c) => [c, terms.service[c]]),
    status: CLIENT_STATUSES.map((c) => [c, terms.clientStatus[c]]),
    language: LANGUAGES.map((c) => [c, terms.language[c]]),
    languages: LANGUAGES.map((c) => [c, terms.language[c]]),
    relationship: CONTACT_RELATIONSHIPS.map((c) => [c, terms.contactRelationship[c]]),
    contact_by: CONTACT_METHODS.map((c) => [c, terms.contactMethod[c]]),
    roles: STAFF_ROLES.map((c) => [c, terms.staffRole[c]]),
    consulting_billed_by: PRIVATE_PAY_UNITS.map((c) => [c, terms.payUnit[c]]),
    training_billed_by: PRIVATE_PAY_UNITS.map((c) => [c, terms.payUnit[c]]),
  };

  return (
    <SettingsPage title={page.label} description={w.lede}>
      <StatusTabs phone="select" label={w.kinds} tabs={IMPORT_KINDS.map((k) => ({ label: terms.importKind[k], href: href(k), current: k === kind }))} />
      <p className="max-w-prose text-secondary">{kind === "staff" ? w.staffNote : kind === "customers" ? w.customerNote : w.order}</p>

      {/* A customer's row has no list and no date. */}
      <SettingsSection
        id="columns-title"
        title={w.columns}
        lede={kind !== "customers" ? w.listNote : undefined}
        actions={
          <a href={`/settings/import/template?kind=${kind}`} className="btn btn-sm max-sm:min-h-11" download>
            <Download aria-hidden className="size-4" />
            {w.template}
          </a>
        }
      >
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.column}</th>
                <th scope="col">{w.needed}</th>
                <th scope="col">{w.takes}</th>
              </tr>
            </thead>
            <tbody>
              {IMPORT_COLUMNS[kind].map((col: ImportColumn) => (
                <tr key={col}>
                  <th scope="row" className="font-mono text-sm font-normal whitespace-nowrap">{col}</th>
                  <td data-label={w.needed} className="whitespace-nowrap">{required.includes(col) ? w.required : w.optional}</td>
                  <td data-label={w.takes}>
                    <span>{w.describe[col]}</span>
                    {codes[col] && <span className="block text-sm text-secondary">{w.codes(codes[col].map(([code, word]) => `${code} (${word})`).join(", "))}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </SettingsSection>

      <ImportPanel key={kind} kind={kind} />
    </SettingsPage>
  );
}
