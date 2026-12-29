import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading, Table } from "@wizeworks/silicaui-react";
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
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { ImportWizard } from "./import-wizard";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.import.label };
}

/**
 * PLAT-13 (D-73, D-176): Owner and Operations bring in what they kept in spreadsheets, in five steps (D-174):
 * what to import, the file, its columns matched to Tendline's, its rows checked, then the import.
 * The kind stays in the address; the columns Tendline takes are drawn here, on the server, for step 1.
 */
export default async function ImportPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const [{ t, terms }, can] = await Promise.all([getWords(), rights()]);
  if (!can.dataImport) notFound();
  const asked = (await searchParams).kind;
  const kind: ImportKind = IMPORT_KINDS.find((k) => k === asked) ?? "clients";
  const w = t.dataImport;
  const page = t.shared.settingsNav.pages.import;
  const required: readonly string[] = IMPORT_REQUIRED[kind];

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
    <ImportWizard
      key={kind}
      kind={kind}
      title={page.label}
      settings={t.shared.settingsNav.title}
      note={kind === "staff" ? w.staffNote : kind === "customers" ? w.customerNote : w.order}
      columns={
        <>
          {kind !== "customers" && <p className="max-w-prose text-sm text-secondary">{w.listNote}</p>}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Heading level={3} size={6}>{w.columns}</Heading>
            <a href={`/settings/import/template?kind=${kind}`} className="btn btn-sm max-sm:min-h-11" download>
              <Download aria-hidden className="size-4" />
              {w.template}
            </a>
          </div>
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
        </>
      }
    />
  );
}
