import { PageAlerts } from "@tendline/ui/alerts";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, Badge, Card, CardBody, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { TENANT_FLAGS, TENANT_FLAGS_NOT_BUILT, type TenantDetail } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { contrastRatio, initials, TENDLINE_COLORS, TEXT_CONTRAST_MIN } from "@tendline/ui";
import { AlertTriangle, CircleCheck, CircleDashed, Lock } from "@tendline/ui/icons";
import { RequestActions } from "@/components/request-actions";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, num } from "@/lib/format";
import { approveLines, requestState } from "@/lib/requests";
import { tenantState } from "@/lib/tenant-state";
import { EditTenantDialog, FlagSwitch, GoLiveButton, InviteOwnerDialog, TenantMore } from "./parts";
import { TenantDomains } from "./domains";

const t = consoleWords;
const w = consoleWords.tenant;
const language = terms("en").language;

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<{ domain?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tenant = await getJson<TenantDetail>(`/platform/tenants/${(await params).slug}`);
  return { title: tenant?.name ?? "Tenant not found" };
}

/** TEN-06 to TEN-09: one agency's addresses, add-ons, data placement, branding, contract and status. */
export default async function TenantPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { domain: selected } = (await searchParams) ?? {};
  const [tenant, me, c] = await Promise.all([getJson<TenantDetail>(`/platform/tenants/${slug}`), currentOperator(), clock()]);
  if (!tenant || !me) notFound();
  const isAdmin = me.roles.includes("platform_admin");
  const s = tenantState(tenant.status);
  // TEN-02: only a connected address answers, so setup counts a connected staff app address.
  const hasApp = tenant.domains.some((d) => d.kind === "app" && d.verifiedAt);
  const open = tenant.requests.find((r) => r.state === "waiting");
  const past = tenant.requests.filter((r) => r !== open).slice(0, 4);
  const ratio = tenant.branding.primary ? contrastRatio(tenant.branding.primary, TENDLINE_COLORS["primary-content"]) : null;

  const canAsk = isAdmin && !open && (tenant.status === "active" || tenant.status === "suspended");
  const facts = [tenant.slug, w.created(c.day(tenant.createdAt)), tenant.status === "active" && tenant.wentLiveAt ? w.liveSince(c.day(tenant.wentLiveAt)) : null].filter(Boolean);

  /*
    D-131, a record: the breadcrumb, the agency's header (its mark, name and state, one line of facts, and its
    buttons: Go live while it is set up, Request access while it is live, and Suspend or Resume behind More, last),
    then the set-up (Status first, as a request may wait on this operator; Domains; Features) beside its facts.
    One column under 64rem of page width, the facts after the set-up.
  */
  return (
    <article aria-labelledby="tenant-name" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.list, href: "/tenants" }, { label: tenant.name }]} />
      <RecordHeader
        titleId="tenant-name"
        title={tenant.name}
        photo={
          <Avatar size="lg" shape="rounded" color="neutral" src={tenant.branding.mark ?? undefined} alt="">
            {initials(tenant.branding.shortName, tenant.branding.displayName)}
          </Avatar>
        }
        badge={<StateLabel text={s.text} tone={s.tone} />}
        facts={
          <>
            <span className="font-mono text-sm">{facts[0]}</span>
            {facts.slice(1).map((f) => ` · ${f}`)}
          </>
        }
        actions={
          (tenant.status === "onboarding" && isAdmin) || tenant.status === "active" || canAsk ? (
            <>
              {tenant.status === "onboarding" && isAdmin && <GoLiveButton tenant={tenant} ready={hasApp && tenant.owners > 0} />}
              {tenant.status === "active" && (
                <Link href={`/break-glass?tenant=${tenant.id}`} className="btn">
                  <Lock aria-hidden />
                  {w.requestAccess}
                </Link>
              )}
              {canAsk && <TenantMore tenant={tenant} />}
            </>
          ) : undefined
        }
      />

      {tenant.status === "onboarding" && (
        <Card className="border-info/40">
          <CardBody className="gap-4">
            <div className="flex flex-col gap-1">
              <Heading level={2} size={5}>Finish setting up</Heading>
              <p className="text-secondary">Nobody can sign in until the agency is live. Go live is at the top of the page.</p>
            </div>
            <ol className="flex flex-col gap-3">
              {[
                { done: hasApp, text: "Connect the staff app address", detail: hasApp ? "Done" : "In Domains below, with Staff app chosen. It answers once its DNS records check out." },
                { done: tenant.owners > 0, text: "Invite the first Owner", detail: tenant.owners ? `${tenant.owners} Owner${tenant.owners === 1 ? "" : "s"} invited` : "They set a password from the email, then invite everyone else." },
              ].map((step) => (
                <li key={step.text} className="flex items-start gap-3">
                  {step.done ? <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" /> : <CircleDashed aria-hidden className="mt-0.5 size-5 shrink-0 text-secondary" />}
                  <span className="flex flex-col">
                    <span className="font-semibold">
                      {step.text}
                      <span className="sr-only">{step.done ? " (done)" : " (to do)"}</span>
                    </span>
                    <span className="text-sm text-secondary">{step.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
            {isAdmin && tenant.owners === 0 && (
              <div>
                <InviteOwnerDialog tenant={tenant} />
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <RecordColumns
        main={
          <>
            <RecordSection id="status" title="Status">
              <CardBody className="gap-3">
                <p className="text-sm text-secondary">
                  {tenant.status === "suspended"
                    ? "Nobody can sign in. Records are kept. Resuming needs a second operator: Resume is under More at the top."
                    : tenant.status === "active"
                      ? "Suspending signs everyone out and stops scheduled work. Data is kept. A second operator must approve it: Suspend is under More at the top."
                      : "Not live yet. Finish setting up above."}
                </p>
                {open && (
                  <div className="flex flex-col gap-2 rounded-box bg-base-200 p-3">
                    <StateLabel {...requestState(open)} />
                    <p className="text-sm">
                      <span className="font-semibold">{t.requestKind[open.kind]}</span> asked by {open.requestedBy.name}, {c.ago(open.requestedAt).toLowerCase()}
                    </p>
                    <p className="text-sm text-secondary">“{open.reason}”</p>
                    <RequestActions
                      id={open.id}
                      title={`${t.requestKind[open.kind]} ${tenant.name}?`}
                      lines={approveLines(open)}
                      canDecide={isAdmin && open.requestedBy.id !== me.id}
                      canEnd={false}
                      canWithdraw={open.requestedBy.id === me.id}
                      tenantName={tenant.name}
                      endTitle=""
                    />
                    {open.requestedBy.id === me.id && <p className="text-sm text-secondary">A second platform admin approves or declines it.</p>}
                  </div>
                )}
                {!isAdmin && !open && (tenant.status === "active" || tenant.status === "suspended") && <p className="text-sm text-secondary">Only a platform admin can ask for this.</p>}
                {past.length > 0 && (
                  <ul className="flex flex-col gap-2 border-t border-base-300 pt-3 text-sm">
                    {past.map((r) => (
                      <li key={r.id} className="flex flex-col">
                        <span>
                          <span className="font-semibold">{t.requestKind[r.kind]}</span> · {t.requestState[r.state].toLowerCase()}
                          {r.decidedAt ? `, ${c.day(r.decidedAt)}` : ""}
                        </span>
                        <span className="text-secondary">
                          {r.requestedBy.name}
                          {r.decidedBy ? `, ${r.state === "declined" ? "declined" : "approved"} by ${r.decidedBy.name}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </RecordSection>

            <RecordSection id="domains" title="Domains">
              <CardBody className="gap-4">
                <TenantDomains tenantId={tenant.id} slug={tenant.slug} domains={tenant.domains} canEdit={isAdmin} selected={selected ?? null} />
                {/* TEN-02: said here, not on the Tenants list. */}
                {tenant.domains.length > 0 && !tenant.customDomain && <p className="text-sm text-secondary">Custom domain not set: every address is a name under Tendline's.</p>}
              </CardBody>
            </RecordSection>

            <RecordSection id="features" title="Features">
              <CardBody className="gap-4">
                <p className="text-sm text-secondary">{isAdmin ? "On applies at once. Off asks first." : "Only a platform admin can turn add-ons on or off."}</p>
                <div className="flex flex-col">
                  {TENANT_FLAGS.map((f) => (
                    <FlagSwitch
                      key={f}
                      tenantId={tenant.id}
                      agency={tenant.name}
                      flag={f}
                      on={tenant.flags[f]}
                      disabled={!isAdmin}
                      noProvider={tenant.noProvider.includes(f)}
                      notBuilt={TENANT_FLAGS_NOT_BUILT.includes(f)}
                    />
                  ))}
                </div>
              </CardBody>
            </RecordSection>
          </>
        }
        side={
          <>
            <RecordSection id="contract" title="Contract" action={isAdmin && <EditTenantDialog tenant={tenant} />}>
              <CardBody>
                <MetadataList layout="stack">
                  <MetadataItem label="Plan">{tenant.plan ?? <span className="text-secondary">Not set</span>}</MetadataItem>
                  <MetadataItem label="Language">{language[tenant.defaultLanguage]}</MetadataItem>
                  <MetadataItem label="Time zone">{(t.timeZone as Record<string, string>)[tenant.timeZone] ?? tenant.timeZone}</MetadataItem>
                </MetadataList>
              </CardBody>
            </RecordSection>

            <RecordSection id="people" title="People" action={isAdmin && tenant.status !== "onboarding" && <InviteOwnerDialog tenant={tenant} />}>
              <CardBody>
                <MetadataList layout="stack">
                  <MetadataItem label="Owners">{num(tenant.owners)}</MetadataItem>
                  <MetadataItem label="Active staff">{num(tenant.activeStaff)}</MetadataItem>
                  <MetadataItem label="Active clients">{num(tenant.activeClients)}</MetadataItem>
                  <MetadataItem label="Last sign-in">{tenant.lastActivity ? c.ago(tenant.lastActivity) : <span className="text-secondary">None yet</span>}</MetadataItem>
                </MetadataList>
              </CardBody>
            </RecordSection>

            <RecordSection id="branding" title="Branding">
              <CardBody className="gap-4">
                <div className="flex items-center gap-3">
                  {tenant.branding.mark ? (
                    <img src={tenant.branding.mark} alt="" className="size-11 rounded-lg object-contain" />
                  ) : (
                    <span
                      aria-hidden
                      className="grid size-11 shrink-0 place-items-center rounded-lg font-bold text-white"
                      style={{ background: tenant.branding.primary ?? "var(--color-neutral)" }}
                    >
                      {initials(tenant.branding.shortName, tenant.branding.displayName)}
                    </span>
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{tenant.branding.displayName}</span>
                    {tenant.branding.primary ? (
                      <span className="text-sm text-secondary">
                        Primary <span className="font-mono">{tenant.branding.primary.toUpperCase()}</span>
                        {ratio ? `, ${ratio.toFixed(1)}:1 with white` : ""}
                      </span>
                    ) : (
                      <span className="text-sm text-secondary">Tendline colours until the agency sets its own</span>
                    )}
                  </span>
                </div>
                {/* TEN-03: white text on the primary colour needs 4.5:1 (WCAG AA), as Settings: Branding checks. */}
                {ratio !== null && ratio < TEXT_CONTRAST_MIN && (
                  <div className="flex flex-col gap-1">
                    <span>
                      <Badge size="sm" color="warning" variant="soft">
                        <AlertTriangle aria-hidden />
                        {t.lowContrast}
                      </Badge>
                    </span>
                    <span className="text-sm text-secondary">{t.lowContrastWhy}</span>
                  </div>
                )}
                <p className="text-sm text-secondary">The agency edits its own branding in its Settings. Shown here read-only.</p>
              </CardBody>
            </RecordSection>

            <RecordSection id="data" title="Where the data lives">
              <CardBody className="gap-3">
                {tenant.movingSince && (
                  <PageAlerts
                    name="tenant-moving"
                    groups={[{ key: tenant.slug, tone: "warning", ids: [tenant.movingSince], items: [{ id: "moving", title: t.moving.title, text: t.moving.now(c.time(tenant.movingSince)) }] }]}
                  />
                )}
                {/* Label above value: the values are sentences. */}
                <MetadataList layout="stack">
                  <MetadataItem label="Database">
                    {t.placement[tenant.placement]}
                    {tenant.databaseRef && <span className="text-secondary"> ({tenant.databaseRef})</span>}
                  </MetadataItem>
                  <MetadataItem label="Backups">35-day point-in-time restore in production, copied to a second region</MetadataItem>
                  <MetadataItem label="Moving it">
                    <span className="text-secondary">{t.moving.how}</span>
                  </MetadataItem>
                </MetadataList>
              </CardBody>
            </RecordSection>
          </>
        }
      />
    </article>
  );
}
