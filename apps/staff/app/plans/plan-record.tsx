import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Avatar, Badge, Breadcrumb, Card, CardBody, Heading, List, ListColGrow, ListRow, Step, Steps } from "@wizeworks/silicaui-react";
import type { Branding, ClientContact, PlanContent, PlanDetail, PlanRow, PlanSectionTemplate, PlanStep, SearchIndex } from "@tendline/contracts";
import { CircleCheck, CircleDashed, QrCode } from "@tendline/ui/icons";
import { clientInitials, fullName, listName } from "@/lib/clients";
import { formatDay, formatShortDay } from "@/lib/format";
import { changed, isEmpty, planState, planWhen, type PlanRights } from "@/lib/plans";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";
import { ReviseDialog, SendDialog, SignDialog, SignersDialog, TakeBackDialog } from "./dialogs";
import { SectionDialog } from "./section-editor";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** CLIENT-02: one version of a plan. A draft is edited section by section in dialogs; a final one is read only. */
export async function PlanRecord({
  plan,
  today,
  staff,
  bcbaIds,
  contacts,
  branding,
  can,
}: {
  plan: PlanDetail;
  today: string;
  staff: SearchIndex["staff"];
  bcbaIds: string[];
  /** The client's contacts, to pick a guardian or facility signer from. */
  contacts: ClientContact[];
  branding: Branding | null;
  /** PLAT-01: writing sections and starting a review need plans write; sending, taking back and signing need signatures write. */
  can: PlanRights;
}) {
  const { lang } = await getWords();
  const draft = plan.status === "draft";
  const prev = plan.previous;
  const cardSection = plan.sections.find((s) => s.kind === "steps" && s.onCard);
  const latest = plan.latestId ? plan.versions.find((v) => v.id === plan.latestId) : null;

  return (
    <article aria-labelledby="plan-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/plans">Plans</Link></li>
        <li><Link href={`/clients/${plan.client.id}`}>{listName(plan.client)}</Link></li>
        <li><span aria-current="page">{words.planType[plan.type]}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 id="plan-title">{plan.title}</h1>
            <Badge variant="outline" className="font-mono">v{plan.version} {words.planStatus[plan.status].toLowerCase()}</Badge>
          </div>
          <p className="text-secondary">
            {fullName(plan.client)} · {plan.regionalCenter}
            {prev && ` · Started from v${prev.version}`}
            {` · ${planWhen(plan, today, lang)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.status === "draft" && can.sign && <SendDialog plan={plan} />}
          {plan.status === "signing" && can.sign && <TakeBackDialog plan={plan} />}
          {plan.status === "final" && !latest && can.write && <ReviseDialog plan={plan} due={planState(plan, today, lang).tone !== "ok"} />}
          {latest && (
            <Link href={`/plans/${latest.id}`} className="btn btn-primary">
              Open v{latest.version} {words.planStatus[latest.status].toLowerCase()}
            </Link>
          )}
        </div>
      </header>

      <Progress plan={plan} />

      {plan.status === "superseded" && latest && (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>This version was replaced</AlertTitle>
            <AlertDescription>It stays on the record as it was signed. Staff use v{latest.version}.</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {plan.status === "final" && plan.reviewDue && planState(plan, today, lang).tone !== "ok" && (
        <Alert color={planState(plan, today, lang).tone === "error" ? "error" : "warning"} variant="soft">
          <AlertContent>
            <AlertTitle>{planState(plan, today, lang).text}</AlertTitle>
            <AlertDescription>
              {latest ? `v${latest.version} is being written.` : "Start a review to copy this plan into a new draft. This version stays in use until the new one is signed."}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[15rem_minmax(0,1fr)_20rem]">
        <nav aria-labelledby="sections" className="hidden xl:block">
          <div className="sticky top-4 flex flex-col gap-1">
          <Heading id="sections" size={6} className="text-secondary">Sections</Heading>
          <List hover>
            {plan.sections.map((s) => (
              <ListRow key={s.key} className="relative justify-between gap-2 px-2.5 py-2">
                <a href={`#${s.key}`} className="after:absolute after:inset-0">{s.title}</a>
                {changed(s.key, plan.content, prev?.content ?? null) && <span className="shrink-0 text-xs text-primary">Changed</span>}
              </ListRow>
            ))}
          </List>
          </div>
        </nav>

        <div className="flex min-w-0 flex-col gap-4">
          {plan.sections.map((s) => (
            <SectionCard key={s.key} plan={plan} section={s} editable={draft && can.write} />
          ))}
        </div>

        {/* Below lg the side column joins the page's single column. While signatures are
            collected, recording them is the job, so "Who signs" comes before the plan's words. */}
        <aside aria-label="Signatures, card and versions" className="contents min-w-0 lg:flex lg:flex-col lg:gap-4">
          <div className={plan.status === "signing" ? "order-first lg:order-none" : undefined}>
            <Signers plan={plan} today={today} staff={staff} bcbaIds={bcbaIds} contacts={contacts} canSign={can.sign} />
          </div>
          {cardSection && <HelpCard plan={plan} section={cardSection} branding={branding} />}
          <Versions plan={plan} />
        </aside>
      </div>
    </article>
  );
}

/** Draft, signatures, final: where this version is. */
function Progress({ plan }: { plan: PlanDetail }) {
  const stage = plan.status === "draft" ? 0 : plan.status === "signing" ? 1 : 2;
  const step = (i: number) => ({ ...(i <= stage ? { color: "primary" as const } : {}), ...(i < stage || stage === 2 ? { "data-content": "✓" } : {}) });
  return (
    <Steps aria-label="Plan status" className="w-full">
      <Step {...step(0)}>
        <span className="flex flex-col">
          <span className="font-semibold">Draft</span>
          <span className="text-secondary">{stage === 0 ? "Being written" : "Done"}</span>
        </span>
      </Step>
      <Step {...step(1)}>
        <span className="flex flex-col">
          <span className="font-semibold">Signatures</span>
          <span className="text-secondary">
            {plan.signatures.total ? `${plan.signatures.signed} of ${plan.signatures.total} signed` : "Nobody listed yet"}
          </span>
        </span>
      </Step>
      <Step {...step(2)}>
        <span className="flex flex-col">
          <span className="font-semibold">Final</span>
          <span className="text-secondary">{plan.finalOn ? formatShortDay(plan.finalOn) : "Locked when signed"}</span>
        </span>
      </Step>
    </Steps>
  );
}

function SectionCard({ plan, section, editable }: { plan: PlanDetail; section: PlanSectionTemplate; editable: boolean }) {
  const value = plan.content[section.key];
  const prev = plan.previous;
  const empty = isEmpty(value);
  return (
    <section id={section.key} aria-labelledby={`${section.key}-h`} className="scroll-mt-4">
      <Card>
        <CardBody className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Heading id={`${section.key}-h`} size={4}>{section.title}</Heading>
              {prev && changed(section.key, plan.content, prev.content) && (
                <Badge size="sm" variant="soft" color="primary">Changed since v{prev.version}</Badge>
              )}
            </div>
            {editable && <SectionDialog planId={plan.id} section={section} value={value} />}
          </div>
          {editable && section.hint && <p className="text-secondary">{section.hint}</p>}
          {empty ? (
            <p className="text-secondary">
              Nothing yet.{editable && section.required ? " Needed before the plan is sent for signature." : ""}
            </p>
          ) : (
            <SectionBody section={section} value={value!} previous={prev?.content ?? null} previousVersion={prev?.version ?? null} />
          )}
          {section.onCard && !empty && <p className="text-secondary">The first {section.onCard} steps print on the H.E.L.P. card.</p>}
        </CardBody>
      </Card>
    </section>
  );
}

export function SectionBody({
  section,
  value,
  previous,
  previousVersion,
}: {
  section: PlanSectionTemplate;
  value: PlanContent[string];
  previous: PlanContent | null;
  previousVersion: number | null;
}) {
  const was = previous?.[section.key];
  switch (section.kind) {
    case "text":
      return <p className="max-w-prose whitespace-pre-line">{value as string}</p>;
    case "list": {
      const before = Array.isArray(was) ? (was as string[]) : null;
      return (
        <List>
          {(value as string[]).map((item, i) => (
            <ListRow key={i} className="justify-between gap-3 px-0 py-2">
              <span>{item}</span>
              {before && !before.includes(item) && (
                <Badge size="sm" variant="soft" color="primary" className="shrink-0">New in this version</Badge>
              )}
            </ListRow>
          ))}
        </List>
      );
    }
    case "steps": {
      const before = Array.isArray(was) ? (was as PlanStep[]) : null;
      return (
        <ol className="flex flex-col gap-4">
          {(value as PlanStep[]).map((s, i) => {
            const old = before?.find((b) => b.title === s.title);
            const note = !before ? null : !old ? "New in this version" : JSON.stringify(old) !== JSON.stringify(s) ? `Changed since v${previousVersion}` : null;
            return (
              <li key={i} className="flex gap-3">
                <Avatar size="sm" aria-hidden className="shrink-0">{i + 1}</Avatar>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{s.title}</span>
                    {note && <Badge size="sm" variant="soft" color="primary">{note}</Badge>}
                  </div>
                  {s.do && (
                    <p>
                      <span className="text-secondary">Do: </span>
                      {s.do}
                    </p>
                  )}
                  {s.say && (
                    <p>
                      <span className="text-secondary">Say: </span>
                      {s.say}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      );
    }
    case "rows":
      return (
        <dl className="grid gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
          {(value as PlanRow[]).map((r, i) => (
            <div key={i} className="contents">
              <dt className="text-secondary">{r.label}</dt>
              <dd>{r.detail}</dd>
            </div>
          ))}
        </dl>
      );
  }
}

function Signers({
  plan,
  today,
  staff,
  bcbaIds,
  contacts,
  canSign,
}: {
  plan: PlanDetail;
  today: string;
  staff: SearchIndex["staff"];
  bcbaIds: string[];
  contacts: ClientContact[];
  canSign: boolean;
}) {
  const signing = plan.status === "signing";
  return (
    <section aria-labelledby="signers-h">
      <Card>
        <CardBody className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <Heading id="signers-h" size={5}>Who signs</Heading>
            {plan.status === "draft" && canSign && <SignersDialog plan={plan} staff={staff} bcbaIds={bcbaIds} contacts={contacts} />}
          </div>
          {plan.signers.length ? (
            <List>
              {plan.signers.map((s) => (
                <ListRow key={s.id} className="flex-wrap items-start gap-2.5 px-0 py-2.5">
                  {s.signedOn ? (
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  ) : (
                    <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
                  )}
                  <ListColGrow className="flex min-w-0 flex-col">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-secondary">
                      {words.signerRole[s.role]}
                      {s.signedOn && s.method
                        ? ` · ${words.signMethod[s.method]}, ${formatShortDay(s.signedOn)}`
                        : signing
                          ? " · Not signed yet"
                          : s.staffId
                            ? " · Signs in the app"
                            : s.portal
                              ? " · Signs in the family portal"
                              : " · Signs on paper"}
                    </span>
                    {signing && canSign && !s.signedOn && (
                      <span className="mt-2">
                        <SignDialog plan={plan} signer={s} today={today} />
                      </span>
                    )}
                  </ListColGrow>
                </ListRow>
              ))}
            </List>
          ) : (
            <p className="text-secondary">Nobody is listed yet. Add who signs before sending.</p>
          )}
          {plan.status === "draft" && (
            <p className="text-secondary">Staff sign in the app. A contact who uses the family portal signs there, and gets an email when the plan is sent. Anyone else signs on paper, and you record the date.</p>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

/** CLIENT-04: what the client's H.E.L.P. card prints from this plan. */
export function HelpCard({ plan, section, branding }: { plan: PlanDetail; section: PlanSectionTemplate; branding: Branding | null }) {
  const steps = ((plan.content[section.key] as PlanStep[] | undefined) ?? []).slice(0, section.onCard ?? 3);
  const mark = (branding?.shortName ?? branding?.displayName ?? "").replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();
  return (
    <section aria-labelledby="card-h">
      <Card>
        <CardBody className="gap-3">
          <Heading id="card-h" size={5}>H.E.L.P. card</Heading>
          <Card className="bg-base-100" role="img" aria-label={`Preview of the H.E.L.P. card for ${clientInitials(plan.client)}`}>
            <div className="flex gap-3 p-3.5">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Avatar size="xs" color="primary" aria-hidden>{mark}</Avatar>
                  {/* The printed card names no one (CLIENT-04). */}
                  H.E.L.P. in a crisis
                </span>
                {steps.length ? (
                  <ol className="list-inside list-decimal">
                    {steps.map((s, i) => (
                      <li key={i}>{s.title}</li>
                    ))}
                  </ol>
                ) : (
                  <span className="text-secondary">The steps print here.</span>
                )}
                {branding?.crisisLineNumber && <span className="font-semibold">Crisis line, any time: {branding.crisisLineNumber}</span>}
              </div>
              <QrCode aria-hidden className="size-12 shrink-0 text-secondary" />
            </div>
          </Card>
          <p className="text-secondary">
            {plan.status === "final"
              ? "Prints from this plan."
              : plan.status === "superseded"
                ? "No longer prints. The card uses the newer final version."
                : `Until v${plan.version} is signed, the card keeps the steps it has.`}
            {plan.card ? ` Card ${plan.card.shortCode} keeps its QR code.` : " This client has no working card."}
          </p>
          <Link href={`/clients/${plan.client.id}/card`} className="link link-hover self-start">{plan.card ? "Print the card" : "Open the client card"}</Link>
        </CardBody>
      </Card>
    </section>
  );
}

function Versions({ plan }: { plan: PlanDetail }) {
  return (
    <section aria-labelledby="versions-h">
      <Card>
        <CardBody className="gap-3">
          <Heading id="versions-h" size={5}>Versions</Heading>
          <List hover>
            {plan.versions.map((v) => {
              const current = v.id === plan.id;
              const sub =
                v.status === "final"
                  ? `Final ${formatDay(v.finalOn!)} · ${plural(v.signers, "signature", "signatures")}`
                  : v.status === "superseded"
                    ? `Final ${formatDay(v.finalOn!)}, then replaced`
                    : v.status === "signing"
                      ? v.signers
                        ? `Sent; ${plural(v.signers, "signature", "signatures")} so far`
                        : "Sent; nobody has signed yet"
                      : `Started ${formatShortDay(v.createdOn)}`;
              return (
                <ListRow key={v.id} className="relative items-start gap-2.5 px-0 py-2.5">
                  {v.status === "final" ? (
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  ) : (
                    <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
                  )}
                  <ListColGrow className="flex min-w-0 flex-col">
                    {current ? (
                      <span aria-current="page" className="font-semibold">
                        <span className="font-mono">v{v.version}</span> · {words.planStatus[v.status]} <span className="font-normal text-secondary">(this one)</span>
                      </span>
                    ) : (
                      <Link href={`/plans/${v.id}`} className="link link-hover after:absolute after:inset-0">
                        <span className="font-mono">v{v.version}</span> · {words.planStatus[v.status]}
                      </Link>
                    )}
                    <span className="text-secondary">{sub}</span>
                  </ListColGrow>
                </ListRow>
              );
            })}
          </List>
        </CardBody>
      </Card>
    </section>
  );
}

