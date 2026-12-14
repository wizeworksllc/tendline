import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Avatar, Badge, Breadcrumb, Card, CardBody, Heading, List, ListColGrow, ListRow, Step, Steps } from "@wizeworks/silicaui-react";
import { isDialablePhone, type Branding, type ClientContact, type PlanContent, type PlanDetail, type PlanReviewers, type PlanRow, type PlanSectionTemplate, type PlanStep, type SearchIndex } from "@tendline/contracts";
import { CircleCheck, CircleDashed, FileText, QrCode } from "@tendline/ui/icons";
import { initials } from "@tendline/ui";
import { clientInitials, fullName, listName } from "@/lib/clients";
import { changed, isEmpty, planState, planWhen, type PlanRights } from "@/lib/plans";
import { getWords } from "@/lib/lang";
import { ReviseDialog, SendDialog, SignDialog, SignersDialog, TakeBackDialog } from "./dialogs";
import { SectionDialog } from "./section-editor";
import { AnswerChangeDialog, AskReviewDialog, MarkReviewedDialog, RemoveReviewDialog, SendBackDialog } from "./review-dialogs";

/** CLIENT-02: one version of a plan. A draft is edited section by section in dialogs; a final one is read only. */
export async function PlanRecord({
  plan,
  today,
  staff,
  bcbaIds,
  contacts,
  branding,
  can,
  me,
  reviewers,
}: {
  plan: PlanDetail;
  today: string;
  /** The signed-in person, to tell the reviewer from the writer. */
  me: string | null;
  /** CLIENT-02: who may review this draft; null when the reader can't ask. */
  reviewers: PlanReviewers["items"] | null;
  staff: SearchIndex["staff"];
  bcbaIds: string[];
  /** The client's contacts, to pick a guardian or facility signer from. */
  contacts: ClientContact[];
  branding: Branding | null;
  /** PLAT-01: writing sections and starting a review need plans write; sending, taking back and signing need signatures write. */
  can: PlanRights;
}) {
  const { lang, t, terms } = await getWords();
  const w = t.clients.plans;
  const draft = plan.status === "draft";
  const prev = plan.previous;
  const cardSection = plan.sections.find((s) => s.kind === "steps" && s.onCard);
  const latest = plan.latestId ? plan.versions.find((v) => v.id === plan.latestId) : null;

  return (
    <article aria-labelledby="plan-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/plans">{w.title}</Link></li>
        <li><Link href={`/clients/${plan.client.id}`}>{listName(plan.client)}</Link></li>
        <li><span aria-current="page">{terms.planType[plan.type]}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 id="plan-title">{plan.title}</h1>
            <Badge variant="outline">{w.badge(plan.version, terms.planStatus[plan.status])}</Badge>
          </div>
          <p className="text-secondary">
            {fullName(plan.client)} · {plan.regionalCenter}
            {prev && w.startedFrom(prev.version)}
            {` · ${planWhen(plan, today, lang)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/plans/${plan.id}/pdf`} target="_blank" rel="noopener" className="btn">
            <FileText aria-hidden />
            {w.previewPdf}
          </a>
          {plan.status === "draft" && can.sign && <SendDialog plan={plan} />}
          {plan.status === "signing" && can.sign && <TakeBackDialog plan={plan} />}
          {plan.status === "final" && !latest && can.write && <ReviseDialog plan={plan} due={planState(plan, today, lang).tone !== "ok"} />}
          {latest && (
            <Link href={`/plans/${latest.id}`} className="btn btn-primary">
              {w.openLatest(latest.version, terms.planStatus[latest.status])}
            </Link>
          )}
        </div>
      </header>

      <Progress plan={plan} />

      {plan.status === "superseded" && latest && (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>{w.replacedTitle}</AlertTitle>
            <AlertDescription>{w.replacedText(latest.version)}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {plan.status === "final" && plan.reviewDue && planState(plan, today, lang).tone !== "ok" && (
        <Alert color={planState(plan, today, lang).tone === "error" ? "error" : "warning"} variant="soft">
          <AlertContent>
            {/* The badge words are short (D-62); the alert names the date. */}
            <AlertTitle>{planState(plan, today, lang).tone === "error" ? planState(plan, today, lang).text : planWhen(plan, today, lang)}</AlertTitle>
            <AlertDescription>
              {latest ? w.beingWrittenNext(latest.version) : w.reviewNote}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[15rem_minmax(0,1fr)_20rem]">
        <nav aria-labelledby="sections" className="hidden xl:block">
          <div className="sticky top-4 flex flex-col gap-1">
          <Heading id="sections" size={6} className="text-secondary">{w.sections}</Heading>
          <List hover>
            {plan.sections.map((s) => (
              <ListRow key={s.key} className="relative justify-between gap-2 px-2.5 py-2">
                <a href={`#${s.key}`} className="row-link">{s.title}</a>
                {changed(s.key, plan.content, prev?.content ?? null) && <span className="shrink-0 text-xs text-primary">{w.changed}</span>}
              </ListRow>
            ))}
          </List>
          </div>
        </nav>

        {/* Below 1280 px the section list is a row of jumps above the plan, scrolled sideways, never a long list. */}
        <nav aria-label={w.sections} className="-mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1 md:col-span-2 lg:col-span-2 xl:hidden">
          {plan.sections.map((s) => (
            <a key={s.key} href={`#${s.key}`} className="btn btn-sm shrink-0 font-normal">
              {s.title}
              {changed(s.key, plan.content, prev?.content ?? null) && <span className="sr-only">, {w.changed}</span>}
              {changed(s.key, plan.content, prev?.content ?? null) && <span aria-hidden className="size-1.5 rounded-full bg-primary" />}
            </a>
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-4 md:col-span-2 lg:col-span-1">
          {plan.sections.map((s) => (
            <SectionCard key={s.key} plan={plan} section={s} editable={draft && can.write} />
          ))}
        </div>

        {/* Below lg the side column joins the page's grid: under the plan's words, two across on a tablet.
            While signatures are collected, recording them is the job, so "Who signs" comes first, full width. */}
        <aside aria-label={w.aside} className="contents min-w-0 lg:flex lg:flex-col lg:gap-4">
          <div className={plan.status === "signing" ? "order-first min-w-0 md:col-span-2 lg:order-none lg:col-span-1" : "min-w-0"}>
            <Signers plan={plan} today={today} staff={staff} bcbaIds={bcbaIds} contacts={contacts} canSign={can.sign} me={me} />
          </div>
          {plan.changeRequests.length > 0 && (
            <div className={plan.changeRequests.some((r) => !r.answeredOn) ? "order-first min-w-0 md:col-span-2 lg:order-none lg:col-span-1" : "min-w-0"}>
              <ChangeRequests plan={plan} canWrite={can.write} />
            </div>
          )}
          {(draft || plan.review) && <Review plan={plan} me={me} reviewers={reviewers} canWrite={can.write} />}
          {cardSection && <HelpCard plan={plan} section={cardSection} branding={branding} />}
          <Versions plan={plan} />
        </aside>
      </div>
    </article>
  );
}

/** Draft, signatures, final: where this version is. */
async function Progress({ plan }: { plan: PlanDetail }) {
  const { t, f } = await getWords();
  const w = t.clients.plans;
  const r = t.clients.plans.review;
  const stage = plan.status === "draft" ? 0 : plan.status === "signing" ? 1 : 2;
  const step = (i: number) => ({ ...(i <= stage ? { color: "primary" as const } : {}), ...(i < stage || stage === 2 ? { "data-content": "✓" } : {}) });
  // CLIENT-02: the optional review sits between writing and signing; it is marked done only when it passed.
  const review = plan.review;
  const reviewText = review
    ? { waiting: r.waitingShort, reviewed: r.reviewedShort, returned: r.returnedShort }[review.state]
    : stage === 0 ? r.optional : r.notAsked;
  return (
    <Steps aria-label={w.progress} className="w-full">
      <Step {...step(0)}>
        <span className="flex flex-col">
          <span className="font-semibold">{w.draft}</span>
          <span className="text-secondary">{stage === 0 ? w.beingWritten : w.done}</span>
        </span>
      </Step>
      <Step {...(review?.state === "reviewed" ? { color: "primary" as const, "data-content": "✓" } : {})}>
        <span className="flex flex-col">
          <span className="font-semibold">{r.step}</span>
          <span className="text-secondary">{reviewText}</span>
        </span>
      </Step>
      <Step {...step(1)}>
        <span className="flex flex-col">
          <span className="font-semibold">{w.signatures}</span>
          <span className="text-secondary">
            {plan.signatures.total ? w.signedOf(plan.signatures.signed, plan.signatures.total) : w.nobodyListed}
          </span>
        </span>
      </Step>
      <Step {...step(2)}>
        <span className="flex flex-col">
          <span className="font-semibold">{w.final}</span>
          <span className="text-secondary">{plan.finalOn ? f.dateShort(plan.finalOn) : w.lockedWhenSigned}</span>
        </span>
      </Step>
    </Steps>
  );
}

async function SectionCard({ plan, section, editable }: { plan: PlanDetail; section: PlanSectionTemplate; editable: boolean }) {
  const w = (await getWords()).t.clients.plans;
  const value = plan.content[section.key];
  const prev = plan.previous;
  const empty = isEmpty(value);
  return (
    <section id={section.key} aria-labelledby={`${section.key}-h`} className="scroll-mt-4">
      <Card>
        <CardBody className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Heading id={`${section.key}-h`} size={5}>{section.title}</Heading>
              {prev && changed(section.key, plan.content, prev.content) && (
                <Badge size="sm" variant="soft" color="primary">{w.changedSince(prev.version)}</Badge>
              )}
            </div>
            {editable && <SectionDialog planId={plan.id} section={section} value={value} />}
          </div>
          {editable && section.hint && <p className="text-secondary">{section.hint}</p>}
          {empty ? (
            <p className="text-secondary">
              {w.nothingYet}{editable && section.required ? w.neededBeforeSend : ""}
            </p>
          ) : (
            <SectionBody section={section} value={value!} previous={prev?.content ?? null} previousVersion={prev?.version ?? null} />
          )}
          {section.onCard && !empty && <p className="text-secondary">{w.stepsOnCard(section.onCard)}</p>}
        </CardBody>
      </Card>
    </section>
  );
}

export async function SectionBody({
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
  const w = (await getWords()).t.clients.plans;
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
                <Badge size="sm" variant="soft" color="primary" className="shrink-0">{w.newInVersion}</Badge>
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
            const note = !before ? null : !old ? w.newInVersion : JSON.stringify(old) !== JSON.stringify(s) && previousVersion !== null ? w.changedSince(previousVersion) : null;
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
                      <span className="text-secondary">{w.doLabel}</span>
                      {s.do}
                    </p>
                  )}
                  {s.say && (
                    <p>
                      <span className="text-secondary">{w.sayLabel}</span>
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
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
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

/** CLIENT-02, PORTAL-03: what portal signers asked to change, open ones first. */
async function ChangeRequests({ plan, canWrite }: { plan: PlanDetail; canWrite: boolean }) {
  const { t, f, terms } = await getWords();
  const w = t.clients.plans.changes;
  const open = plan.changeRequests.some((r) => !r.answeredOn);
  return (
    <section aria-labelledby="changes-h">
      <Card className={open ? "border-warning" : undefined}>
        <CardBody className="gap-3">
          <Heading id="changes-h" size={5}>{w.heading}</Heading>
          {open && <p className="text-sm text-secondary">{w.text}</p>}
          <ul className="flex flex-col gap-3">
            {plan.changeRequests.map((r) => (
              <li key={r.id} className="flex flex-col gap-1.5 border-t border-base-300 pt-3 first:border-t-0 first:pt-0">
                <span className="text-sm font-semibold">{w.asked(r.from, terms.signerRole[r.role], f.shortDay(r.askedOn))}</span>
                <blockquote className="border-l-2 border-base-300 pl-3 whitespace-pre-line">{r.note}</blockquote>
                {r.answeredOn ? (
                  <span className="text-sm text-secondary">{w.answered(f.shortDay(r.answeredOn), r.answeredBy)}</span>
                ) : (
                  canWrite && <div><AnswerChangeDialog plan={plan} requestId={r.id} /></div>
                )}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </section>
  );
}

/** CLIENT-02: the optional supervisor review. The writer asks; only the reviewer answers. */
async function Review({ plan, me, reviewers, canWrite }: { plan: PlanDetail; me: string | null; reviewers: PlanReviewers["items"] | null; canWrite: boolean }) {
  const { t, f } = await getWords();
  const w = t.clients.plans.review;
  const review = plan.review;
  const draft = plan.status === "draft";
  const mine = !!review && review.reviewer.id === me;
  const canAsk = draft && canWrite && !mine && (!review || review.state === "returned");
  return (
    <section aria-labelledby="review-h">
      <Card>
        <CardBody className="gap-3">
          <Heading id="review-h" size={5}>{w.heading}</Heading>
          {!review ? (
            <p className="text-secondary">{w.none}</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <p>
                {review.state === "waiting"
                  ? w.waiting(review.reviewer.name, review.askedOn ? f.shortDay(review.askedOn) : "")
                  : review.state === "reviewed"
                    ? w.reviewed(review.reviewer.name, f.shortDay(review.reviewedOn!))
                    : w.returned(review.reviewer.name)}
              </p>
              {review.note && (
                <blockquote className="border-l-2 border-base-300 pl-3 text-secondary">
                  <span className="sr-only">{w.note}: </span>
                  {review.note}
                </blockquote>
              )}
            </div>
          )}
          {draft && (canAsk || mine || (canWrite && review && review.state !== "returned")) && (
            <div className="flex flex-wrap gap-2">
              {mine && review!.state === "waiting" && (
                <>
                  <MarkReviewedDialog plan={plan} />
                  <SendBackDialog plan={plan} />
                </>
              )}
              {canAsk && (reviewers?.length ? <AskReviewDialog plan={plan} reviewers={reviewers} again={!!review} /> : <p className="text-sm text-secondary">{w.noReviewers}</p>)}
              {canWrite && !mine && review && review.state !== "returned" && <RemoveReviewDialog plan={plan} />}
            </div>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

async function Signers({
  plan,
  today,
  staff,
  bcbaIds,
  contacts,
  canSign,
  me,
}: {
  plan: PlanDetail;
  today: string;
  staff: SearchIndex["staff"];
  bcbaIds: string[];
  contacts: ClientContact[];
  canSign: boolean;
  /** The reader's staff id: anyone named as a staff signer signs their own line (CLIENT-02). */
  me: string | null;
}) {
  const { t, terms, f } = await getWords();
  const w = t.clients.plans;
  const signing = plan.status === "signing";
  return (
    <section aria-labelledby="signers-h">
      <Card>
        <CardBody className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <Heading id="signers-h" size={5}>{w.whoSigns}</Heading>
            {plan.status === "draft" && canSign && <SignersDialog plan={plan} staff={staff} bcbaIds={bcbaIds} contacts={contacts} />}
          </div>
          {signing && plan.signBy && (
            <p className={`text-sm ${plan.signBy < today ? "text-warning" : "text-secondary"}`}>{w.signByLine(f.dateShort(plan.signBy))}</p>
          )}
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
                      {terms.signerRole[s.role]}
                      {s.signedOn && s.method
                        ? w.signedWith(terms.signMethod[s.method] + (s.typed ? w.typedName : ""), f.dateShort(s.signedOn))
                        : signing
                          ? w.notSigned
                          : s.staffId
                            ? w.signsApp
                            : s.portal
                              ? w.signsPortal
                              : w.signsPaper}
                    </span>
                    {signing && !s.signedOn && (canSign || (me !== null && s.staffId === me)) && (
                      <span className="mt-2">
                        <SignDialog plan={plan} signer={s} today={today} ownOnly={!canSign} />
                      </span>
                    )}
                  </ListColGrow>
                </ListRow>
              ))}
            </List>
          ) : (
            <p className="text-secondary">{w.nobodyYet}</p>
          )}
          {plan.status === "draft" && (
            <p className="text-secondary">{w.draftNote}</p>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

/** CLIENT-04: what the client's H.E.L.P. card prints from this plan. */
export async function HelpCard({ plan, section, branding }: { plan: PlanDetail; section: PlanSectionTemplate; branding: Branding | null }) {
  const { t } = await getWords();
  const w = t.clients.plans;
  const steps = ((plan.content[section.key] as PlanStep[] | undefined) ?? []).slice(0, section.onCard ?? 3);
  // The same letters as the agency tile everywhere else: "Sierra Foothill" is SF, not SI.
  const mark = branding ? initials(branding.shortName, branding.displayName) : "";
  return (
    <section aria-labelledby="card-h">
      <Card>
        <CardBody className="gap-3">
          <Heading id="card-h" size={5}>{w.helpCard}</Heading>
          <Card className="bg-base-100" role="img" aria-label={w.preview(clientInitials(plan.client))}>
            <div className="flex gap-3 p-3.5">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Avatar size="xs" color="primary" aria-hidden>{mark}</Avatar>
                  {/* The printed card names no one (CLIENT-04). */}
                  {t.clients.card.helpTitle}
                </span>
                {steps.length ? (
                  <ol className="list-inside list-decimal">
                    {steps.map((s, i) => (
                      <li key={i}>{s.title}</li>
                    ))}
                  </ol>
                ) : (
                  <span className="text-secondary">{w.stepsHere}</span>
                )}
                {/* CLIENT-04: only a number people can dial; a placeholder never shows as the crisis line. */}
                {branding?.crisisLineNumber && isDialablePhone(branding.crisisLineNumber) && <span className="font-semibold">{w.crisisLine(branding.crisisLineNumber)}</span>}
              </div>
              <QrCode aria-hidden className="size-12 shrink-0 text-secondary" />
            </div>
          </Card>
          <p className="text-secondary">
            {plan.status === "final"
              ? w.printsFromThis
              : plan.status === "superseded"
                ? w.noLongerPrints
                : w.untilSigned(plan.version)}
            {plan.card ? w.keepsQr(plan.card.shortCode) : w.noCard}
          </p>
          <Link href={`/clients/${plan.client.id}/card`} className="link link-hover self-start">{plan.card ? w.printCard : w.openCard}</Link>
        </CardBody>
      </Card>
    </section>
  );
}

async function Versions({ plan }: { plan: PlanDetail }) {
  const { t, terms, f } = await getWords();
  const w = t.clients.plans;
  return (
    <section aria-labelledby="versions-h">
      <Card>
        <CardBody className="gap-3">
          <Heading id="versions-h" size={5}>{w.versions}</Heading>
          <List hover>
            {plan.versions.map((v) => {
              const current = v.id === plan.id;
              const sub =
                v.status === "final"
                  ? w.finalOn(f.date(v.finalOn!), v.signers)
                  : v.status === "superseded"
                    ? w.finalReplaced(f.date(v.finalOn!))
                    : v.status === "signing"
                      ? v.signers
                        ? w.sentSoFar(v.signers)
                        : w.sentNone
                      : w.started(f.dateShort(v.createdOn));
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
                        <span className="font-mono">v{v.version}</span> · {terms.planStatus[v.status]} <span className="font-normal text-secondary">{w.thisOne}</span>
                      </span>
                    ) : (
                      <Link href={`/plans/${v.id}`} className="link link-hover row-link">
                        <span className="font-mono">v{v.version}</span> · {terms.planStatus[v.status]}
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

