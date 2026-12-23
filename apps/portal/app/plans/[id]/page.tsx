import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { LEGAL_REPRESENTATIVES, PLAN_REPORT_KIND, type ContactRelationship, type PlanRow, type PlanSectionTemplate, type PlanSectionValue, type PlanStep, type PortalPlan } from "@tendline/contracts";
import { terms as termsIn, type PortalWords } from "@tendline/i18n";
import { CallForHelp } from "@tendline/ui/call-for-help";
import { CircleCheck, Clock, Download, Send } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { ChangeItem } from "@/components/plan-changes";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { PAGE, READING, TopBar } from "@/components/top-bar";
import { apiJson, getBranding } from "@/lib/api";
import { longDay } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  return { title: plan?.title ?? "Plan" };
}

const isEmpty = (v: PlanSectionValue | undefined) => v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");

/** One line that says what a section holds, for the "In this plan" list. */
function summary(s: PlanSectionTemplate, v: PlanSectionValue | undefined, t: PortalWords): string {
  if (isEmpty(v)) return t.empty;
  if (s.kind === "text") {
    const text = (v as string).trim();
    return text.length > 90 ? `${text.slice(0, 88).trimEnd()}…` : text;
  }
  if (s.kind === "steps") return t.steps((v as PlanStep[]).length);
  if (s.kind === "rows") return (v as PlanRow[]).map((r) => r.label).join(", ");
  const items = v as string[];
  // Items can hold commas ("Loud, crowded rooms"), so never join them with one.
  return items.length === 1 ? items[0]! : t.andMore(items[0]!, items.length - 1);
}

/**
 * P05: how a contact row names a person. Staff type the row labels in the plan ("Guardian", "BCBA").
 * A row that names the reader's own relationship, in either language, says "Guardian · you"; a parent,
 * guardian or conservator is the client's legal representative, so any of those three is them. A
 * "BCBA" row names the plan's BCBA. Any other row stays as staff typed it. No phone is shown: the
 * portal only knows the reader and the BCBA's name, never another family member's details.
 */
function rowNamer(relationship: ContactRelationship | null, bcba: string | null, t: PortalWords) {
  const mine = new Set<string>();
  if (relationship) {
    const rels = LEGAL_REPRESENTATIVES.includes(relationship) ? LEGAL_REPRESENTATIVES : [relationship];
    for (const lang of ["en", "es"] as const) for (const r of rels) mine.add(termsIn(lang).contactRelationship[r].toLocaleLowerCase(lang));
  }
  return (label: string): { name: string; role: string | null } => {
    const key = label.trim().toLocaleLowerCase();
    if (mine.has(key)) return { name: t.youMark(label), role: null };
    if (key === "bcba" && bcba) return { name: bcba, role: label };
    return { name: label, role: null };
  };
}

/** The plan's PDF, in the page's language. */
function PdfLink({ id, lang, label, text }: { id: string; lang: string; label: string; text: string }) {
  return (
    <a href={`/plans/${id}/pdf?lang=${lang}`} download className="btn" aria-label={label}>
      <Download aria-hidden />
      {text}
    </a>
  );
}

/** A quote staff typed with or without its own quote marks, shown with one pair. */
const unquote = (text: string) => text.trim().replace(/^["“”]+|["“”]+$/g, "");

/** PORTAL-02, PORTAL-03: a plan as the family reads it, with what changed and who signs. */
export default async function PlanPage({ params, searchParams }: Params & { searchParams: Promise<{ signed?: string; asked?: string }> }) {
  const me = await signedIn();
  const plan = await apiJson<PortalPlan>(`/portal/plans/${(await params).id}`);
  if (!plan) notFound();
  const { signed, asked } = await searchParams;
  const { lang, t, terms } = await words(me);
  const today = await readerToday();
  const day = (d: string) => longDay(d, lang, today);
  const visible = plan.sections.filter((s) => !isEmpty(plan.content[s.key]));
  const changeOf = new Map((plan.changes?.sections ?? []).map((c) => [c.key, c]));

  const signLink = plan.mySigner ? `/plans/${plan.id}/sign` : null;
  // CRISIS-01: a plan with steps for the H.E.L.P. card is followed in a crisis, so it opens with
  // one-tap calls: the agency's crisis line (its own setting, never a number in code) and 911.
  const crisis = plan.sections.some((s) => s.onCard);
  const branding = crisis ? await getBranding() : null;
  const nameRow = rowNamer(me.clients.find((c) => c.id === plan.client.id)?.relationship ?? null, plan.bcba, t);

  const back = plan.mySigner ? { href: "/", label: t.home } : { href: "/documents", label: t.documents };

  /*
    D-131, a record: the bar holds the plan's name (from 1024 px under the breadcrumb, with Download PDF and
    Review and sign beside it), then one line of facts, then the plan beside its side cards. One column under 64rem
    of page width: what changed and the whole plan, then asking for a change, what is in it and who signs. A phone
    signs from the bar above the dock.
  */
  return (
    <>
      <TopBar
        back={{ href: back.href, label: t.back }}
        crumbs={[back, { label: plan.title }]}
        title={plan.title}
        titleId="plan-title"
        actions={
          <>
            <PdfLink id={plan.id} lang={lang} label={t.pdfLabel(plan.title, plan.version)} text={t.pdf} />
            {signLink && (
              <Link href={signLink} className="btn btn-primary">
                {t.reviewAndSign}
              </Link>
            )}
          </>
        }
        className={READING}
      />
      <main className={`${PAGE} ${READING} ${signLink ? "pb-40 lg:pb-12" : ""}`}>
        <article aria-labelledby="plan-title" className="flex flex-col gap-4 md:gap-5">
          {signed === "1" && !plan.mySigner && (
            <Alert color="success" variant="soft" role="status">
              <CircleCheck aria-hidden />
              <AlertContent>
                <AlertTitle>{t.signedThanks}</AlertTitle>
                <AlertDescription>{t.signedThanksBody}</AlertDescription>
              </AlertContent>
            </Alert>
          )}

          {plan.myChange && (
            <Alert color={asked === "1" ? "success" : "info"} variant="soft" role="status">
              <Send aria-hidden />
              <AlertContent>
                <AlertTitle>{asked === "1" ? t.changeSent : t.youAsked(day(plan.myChange.askedOn))}</AlertTitle>
                <AlertDescription className="flex flex-col gap-1">
                  <span className="whitespace-pre-line italic">{plan.myChange.note}</span>
                  <span>{asked === "1" ? t.changeSentBody : t.youAskedBody}</span>
                </AlertDescription>
              </AlertContent>
            </Alert>
          )}

          {/* Who it is for, then when it was sent or put in use and its version: one line under the title (D-105). */}
          <p className="text-secondary">
            <span className="font-semibold text-base-content">{plan.client.name}</span>
            {" · "}
            {/* PORTAL-02: a signed report is shared to read, never "in use". */}
            {[plan.status === "final" && plan.finalOn ? (PLAN_REPORT_KIND[plan.type] ? t.sharedOn : t.finalSince)(day(plan.finalOn)) : plan.sentOn ? t.sentBy(day(plan.sentOn), plan.bcba) : null, t.version(plan.version)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {/* From 1024 px Download PDF sits in the bar, beside the title. */}
          <div className="lg:hidden">
            <PdfLink id={plan.id} lang={lang} label={t.pdfLabel(plan.title, plan.version)} text={t.pdf} />
          </div>

          <RecordColumns
            main={
              <>
                {/* CRISIS-01: the calls come first on every width, before anything to read. */}
                {crisis && <CallForHelp crisisLine={branding?.crisisLineNumber ?? null} people={[]} t={t.callHelp} />}

                {plan.changes && (
                  <RecordSection id="changes" title={t.changedFrom(plan.changes.version)}>
                    <CardBody className="gap-1.5 pb-2.5">
                      {plan.changes.sections.length ? (
                        <ul className="flex flex-col">
                          {plan.changes.sections.map((c) => (
                            <ChangeItem key={c.key} change={c} t={t} link />
                          ))}
                        </ul>
                      ) : (
                        <p className="py-1">{t.noChanges}</p>
                      )}
                    </CardBody>
                  </RecordSection>
                )}

                <section id="whole" aria-labelledby="whole-title" className="flex scroll-mt-20 flex-col gap-3">
                  <Heading id="whole-title" level={2} size={5}>{t.wholePlan}</Heading>
                  {visible.map((s) => (
                    <Card key={s.key} id={s.key} className="scroll-mt-20 md:scroll-mt-24">
                      <CardBody className="gap-2 md:gap-3">
                        <div className="flex items-center justify-between gap-3">
                          <Heading level={3} size={6}>{s.title}</Heading>
                          {changeOf.has(s.key) && (
                            <Badge color="primary" variant="soft" size="sm" className="shrink-0">
                              {t.changedMark}
                            </Badge>
                          )}
                        </div>
                        {/* Long lines are hard to read: the text keeps a reading width on a wide screen. */}
                        <div className="max-w-prose">
                          <SectionBody section={s} value={plan.content[s.key]!} added={changeOf.get(s.key)?.added ?? []} version={plan.version} nameRow={nameRow} t={t} />
                        </div>
                      </CardBody>
                    </Card>
                  ))}
                </section>
              </>
            }
            side={
              <>
                {plan.mySigner && !plan.myChange && (
                  <RecordSection
                    id="ask-change"
                    title={t.askChangeTitle}
                    action={
                      <Link href={`/plans/${plan.id}/change`} className="btn btn-sm max-sm:min-h-11">
                        {t.askChange}
                      </Link>
                    }
                  >
                    <CardBody>
                      <p className="text-sm text-secondary">{t.askChangeText}</p>
                    </CardBody>
                  </RecordSection>
                )}

                <RecordSection id="in-plan" title={t.inThisPlan}>
                  <ul className="flex flex-col">
                    {plan.sections.map((s) => (
                      <li key={s.key} className="border-t border-base-300 first:border-t-0">
                        {/* The whole row is the target. */}
                        <a href={isEmpty(plan.content[s.key]) ? undefined : `#${s.key}`} className="flex min-h-11 flex-col justify-center gap-0.5 px-4 py-3 text-base-content no-underline md:px-5">
                          <span className="font-semibold">{s.title}</span>
                          <span className="text-sm text-secondary">{summary(s, plan.content[s.key], t)}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </RecordSection>

                <RecordSection id="signers" title={t.whoSigns}>
                  <CardBody>
                    <ul className="flex flex-col gap-2.5">
                      {plan.signers.map((s, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          {s.signedOn ? <CircleCheck aria-hidden className="mt-0.5 size-4.5 shrink-0 text-success" /> : <Clock aria-hidden className="mt-0.5 size-4.5 shrink-0 text-secondary" />}
                          <span className="flex min-w-0 flex-col">
                            <span className="font-medium">
                              {s.name}
                              {s.you && <span className="font-normal text-secondary"> ({t.you})</span>}
                            </span>
                            <span className="text-sm text-secondary">
                              {terms.signerRole[s.role]} · {s.signedOn ? t.signedOn(day(s.signedOn)) : t.notSigned}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardBody>
                </RecordSection>
              </>
            }
          />
        </article>
      </main>
      {signLink && (
        <ActionFooter tablet>
          <Link href={signLink} className="btn btn-primary btn-lg w-full md:w-auto md:px-8">
            {t.reviewAndSign}
          </Link>
        </ActionFooter>
      )}
    </>
  );
}

/** "New in version 3": the mark on a list item, step or row this version added. */
function NewMark({ version, t }: { version: number; t: PortalWords }) {
  return (
    <Badge color="primary" variant="soft" size="sm" className="ms-2 align-middle">
      {t.newIn(version)}
    </Badge>
  );
}

function SectionBody({ section, value, added, version, nameRow, t }: { section: PlanSectionTemplate; value: PlanSectionValue; added: string[]; version: number; nameRow: ReturnType<typeof rowNamer>; t: PortalWords }) {
  if (section.kind === "text") return <p className="whitespace-pre-line">{value as string}</p>;
  if (section.kind === "steps") {
    return (
      <ol className="flex flex-col gap-3">
        {(value as PlanStep[]).map((step, i) => (
          <li key={i} className="flex gap-3">
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-content">
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">
                {step.title}
                {added.includes(step.title) && <NewMark version={version} t={t} />}
              </span>
              {step.do && (
                <span>
                  <span className="font-medium text-secondary">{t.stepDo}: </span>
                  {step.do}
                </span>
              )}
              {step.say && (
                <span>
                  <span className="font-medium text-secondary">{t.stepSay}: </span>“{unquote(step.say)}”
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  if (section.kind === "rows") {
    return (
      <dl className="flex flex-col">
        {(value as PlanRow[]).map((row, i) => {
          const who = nameRow(row.label);
          return (
            <div key={i} className="flex flex-col gap-0.5 border-t border-base-300 py-2.5 first:border-t-0 first:pt-0">
              <dt className="font-semibold">
                {who.name}
                {who.role && <span className="font-normal text-secondary"> · {who.role}</span>}
                {added.includes(row.detail ? `${row.label}: ${row.detail}` : row.label) && <NewMark version={version} t={t} />}
              </dt>
              <dd className="text-secondary">{row.detail}</dd>
            </div>
          );
        })}
      </dl>
    );
  }
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5">
      {(value as string[]).map((item, i) => (
        <li key={i}>
          {item}
          {added.includes(item) && <NewMark version={version} t={t} />}
        </li>
      ))}
    </ul>
  );
}
