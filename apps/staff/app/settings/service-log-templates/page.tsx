import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { LOG_KEYS } from "@tendline/contracts";
import { logFieldLabel } from "@tendline/i18n";
import { ChevronRight, Lock } from "@tendline/ui/icons";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getServiceLogTemplates } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["service-log-templates"].label };
}

/** VISIT-28 (D-146): what a consultant fills in on the service log, one form per service. Every service has one. */
export default async function ServiceLogTemplatesPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const [{ templates }, { t: words, terms, f: format, lang }, { service }] = await Promise.all([getServiceLogTemplates(), getWords(), searchParams]);
  const w = words.serviceLogs.templates;
  const n = words.settings.noteTemplates;
  const open = templates.find((t) => t.service === service) ?? templates[0]!;
  return (
    <SettingsPage title={words.shared.settingsNav.pages["service-log-templates"].label} description={w.lede}>
      <Card>
        <Table size="sm" stack="xl">
          <thead>
            <tr>
              <th scope="col">{words.serviceLogs.form.service}</th>
              <th scope="col" className="text-right">{n.fields}</th>
              <th scope="col">{n.version}</th>
              <th scope="col">{n.saved}</th>
              <th className="@max-xl:hidden"><span className="sr-only">{words.serviceLogs.open}</span></th>
            </tr>
          </thead>
          <tbody>
            {templates.map((t) => (
              <tr key={t.service} aria-current={t.service === open.service ? "true" : undefined} className="row-link-host">
                <th scope="row" className="font-normal">
                  <Link href={`/settings/service-log-templates?service=${t.service}`} className="row-link font-semibold">{terms.serviceLong[t.service]}</Link>
                </th>
                <td data-label={n.fields} className="text-right tabular-nums">{t.fields.length}</td>
                <td>{t.version ? <Badge variant="outline" className="font-mono">v{t.version}</Badge> : w.standard}</td>
                <td className="whitespace-nowrap">{t.savedOn ? format.date(t.savedOn) : <span className="text-secondary">{w.notChanged}</span>}</td>
                <td className="w-8 @max-xl:hidden"><ChevronRight aria-hidden className="size-4 text-secondary" /></td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <SettingsSection
        id="template-fields"
        title={terms.serviceLong[open.service]}
        lede={w.keeps}
        actions={<Link href={`/settings/service-log-templates/${open.service}/edit`} className="btn btn-sm max-sm:min-h-11">{n.editTemplate}</Link>}
      >
        <Card>
          <CardBody className="py-2">
            <List>
              {open.fields.map((f) => (
                <ListRow key={f.key} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-3">
                  <span className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
                    <span className="font-semibold">{logFieldLabel(f, lang)}</span>
                    <span className="text-secondary">{[terms.noteFieldKind[f.kind], f.options?.join(", ")].filter(Boolean).join(": ")}</span>
                    {f.hint && <span className="text-secondary">{f.hint}</span>}
                    {f.minSentences && <span className="text-secondary">{n.atLeast(f.minSentences)}</span>}
                  </span>
                  {f.key === LOG_KEYS.performed ? (
                    <span className="flex items-center gap-1.5 text-secondary"><Lock aria-hidden className="size-4" />{w.always}</span>
                  ) : f.required ? (
                    <Badge variant="soft">{n.required}</Badge>
                  ) : (
                    <span className="text-secondary">{n.optional}</span>
                  )}
                </ListRow>
              ))}
            </List>
          </CardBody>
        </Card>
        <p className="text-sm text-secondary">{w.everyLog}</p>
      </SettingsSection>
    </SettingsPage>
  );
}
