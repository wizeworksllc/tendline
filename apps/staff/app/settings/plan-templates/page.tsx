import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { PLAN_TYPES, type PlanSectionTemplate } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getPlanTemplates } from "./data";
import { EditTemplateDialog, NewTemplateDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["plan-templates"].label };
}

/** CLIENT-03, PLAT-07: the sections, signers and review time of each kind of plan. */
export default async function PlanTemplatesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [{ templates }, { t: words, terms, f: format }] = await Promise.all([getPlanTemplates(), getWords()]);
  const w = words.settings.planTemplates;
  const wanted = (await searchParams).type;
  const open = templates.find((t) => t.type === wanted) ?? templates[0];
  const missing = PLAN_TYPES.filter((x) => !templates.some((t) => t.type === x));
  const review = (months: number | null) => (months ? w.reviewEvery(months) : w.never);
  const signers = (roles: readonly (keyof typeof terms.signerRole)[]) => roles.map((r) => terms.signerRole[r]).join(", ");

  return (
    <SettingsPage
      title={words.shared.settingsNav.pages["plan-templates"].label}
      description={w.lede}
      actions={missing.length ? <NewTemplateDialog types={missing} /> : undefined}
    >
      {templates.length === 0 || !open ? (
        <Card>
          <CardBody>
            <EmptyState icon={<FileText aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      ) : (
        <>
          {/* VISIT-08: the consultant app counts behaviors only from a table marked as the target behaviors. */}
          {!templates.some((t) => t.sections.some((s) => s.kind === "rows" && s.targets)) && (
            <Alert color="warning" variant="soft">
              <AlertContent>
                <AlertTitle>{w.noTargets}</AlertTitle>
                <AlertDescription>{w.noTargetsText}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
          <section aria-labelledby="templates" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="templates" className="sr-only">{w.templates}</Heading>
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col">{w.template}</th>
                    <th scope="col" className="text-right">{w.sections}</th>
                    <th scope="col" className="hidden @xl:table-cell">{w.signers}</th>
                    <th scope="col" className="hidden @2xl:table-cell">{w.review}</th>
                  </tr>
                </thead>
                <tbody>
                  {templates.map((t) => {
                    const current = t.id === open.id;
                    return (
                      // D-64: the whole row opens the template; the open one is marked by the row, not the link.
                      <tr key={t.id} aria-current={current ? "true" : undefined} className="row-link-host">
                        <th scope="row" className="font-normal">
                          <Link href={`/settings/plan-templates?type=${t.type}`} className="row-link font-semibold">
                            {t.name}
                          </Link>
                          {/* The kind, unless the name already says it ("De-escalation guide"). */}
                          {t.name.trim().toLowerCase() !== terms.planType[t.type].trim().toLowerCase() && (
                            <span className="block text-sm text-secondary">{terms.planType[t.type]}</span>
                          )}
                        </th>
                        <td data-label={w.sections} className="text-right tabular-nums">{t.sections.length}</td>
                        <td className="hidden @xl:table-cell">{signers(t.signerRoles)}</td>
                        <td className="hidden whitespace-nowrap @2xl:table-cell">{review(t.reviewMonths)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          </section>

          <section aria-labelledby="template-sections" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <Heading level={2} size={5} id="template-sections">{open.name}</Heading>
                <span className="text-secondary">{w.savedLine(terms.planType[open.type], format.date(open.savedOn), open.savedBy?.name ?? null)}</span>
                <span className="text-secondary">{w.inUse(open.plans)}</span>
              </div>
              <EditTemplateDialog key={`${open.type}:${open.savedOn}:${open.sections.map((s) => s.key).join(",")}`} template={open} />
            </div>
            <Card>
              <CardBody className="py-2">
                <List>
                  <ListRow className="flex-col items-start gap-0.5 px-0 py-3">
                    <span className="font-semibold">{w.whoSigns}</span>
                    <span className="text-secondary">{open.signerRoles.length ? signers(open.signerRoles) : w.nobody}</span>
                  </ListRow>
                  <ListRow className="flex-col items-start gap-0.5 px-0 py-3">
                    <span className="font-semibold">{w.review}</span>
                    <span className="text-secondary">{review(open.reviewMonths)}</span>
                  </ListRow>
                  {open.nameEs && (
                    <ListRow className="flex-col items-start gap-0.5 px-0 py-3">
                      <span className="font-semibold">{w.spanishName}</span>
                      <span lang="es" className="text-secondary">{open.nameEs}</span>
                    </ListRow>
                  )}
                </List>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="py-2">
                <List aria-label={w.sectionsLegend}>
                  {open.sections.map((s) => (
                    <ListRow key={s.key} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-3">
                      <SectionText section={s} w={w} />
                      {s.required ? <Badge variant="soft">{w.required}</Badge> : <span className="text-secondary">{w.optional}</span>}
                    </ListRow>
                  ))}
                </List>
              </CardBody>
            </Card>
          </section>
        </>
      )}
    </SettingsPage>
  );
}

function SectionText({ section: s, w }: { section: PlanSectionTemplate; w: Awaited<ReturnType<typeof getWords>>["t"]["settings"]["planTemplates"] }) {
  return (
    <span className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
      <span className="font-semibold">{s.title}</span>
      <span className="text-secondary">{`${w.kinds[s.kind]}: ${w.kindText[s.kind]}`}</span>
      {s.hint && <span className="text-secondary">{s.hint}</span>}
      {s.es?.title && <span lang="es" className="text-secondary">{w.spanish(s.es.title)}</span>}
      {s.onCard ? <span className="text-secondary">{w.onCard(s.onCard)}</span> : null}
      {s.targets && <span className="text-secondary">{w.targets}</span>}
    </span>
  );
}
