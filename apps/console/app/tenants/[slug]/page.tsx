import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, Badge, Breadcrumb, Card, CardBody, Heading, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import { TENANT_FLAGS, type TenantDetail } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { contrastRatio, initials, TENDLINE_COLORS } from "@tendline/ui";
import { CircleCheck, CircleDashed, Lock } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { RequestActions } from "@/components/request-actions";
import { StateLabel } from "@/components/state-label";
import { currentOperator, getJson } from "@/lib/api";
import { clock, num } from "@/lib/format";
import { approveLines, requestState } from "@/lib/requests";
import { STACK_LINE } from "@/lib/stack";
import { tenantState } from "@/lib/tenant-state";
import { AddDomainDialog, AskDialog, DomainActions, EditTenantDialog, FlagSwitch, GoLiveButton, InviteOwnerDialog } from "./parts";

const t = consoleWords;
const domainKind = terms("en").domainKind;
const language = terms("en").language;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tenant = await getJson<TenantDetail>(`/platform/tenants/${(await params).slug}`);
  return { title: tenant?.name ?? "Tenant not found" };
}

/** One section of the page: a heading, an optional action, and its body. */
function Section({ title, action, className, children }: { title: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <Card className={`min-w-0 ${className ?? ""}`}>
      <CardBody className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Heading level={2} size={5}>{title}</Heading>
          {action}
        </div>
        {children}
      </CardBody>
    </Card>
  );
}

/** TEN-06 to TEN-09: one agency's addresses, add-ons, data placement, branding, contract and status. */
export default async function TenantPage({ params }: Props) {
  const { slug } = await params;
  const [tenant, me, c] = await Promise.all([getJson<TenantDetail>(`/platform/tenants/${slug}`), currentOperator(), clock()]);
  if (!tenant || !me) notFound();
  const isAdmin = me.roles.includes("platform_admin");
  const s = tenantState(tenant.status);
  const hasApp = tenant.domains.some((d) => d.kind === "app");
  const open = tenant.requests.find((r) => r.state === "waiting");
  const past = tenant.requests.filter((r) => r !== open).slice(0, 4);
  const ratio = tenant.branding.primary ? contrastRatio(tenant.branding.primary, TENDLINE_COLORS["primary-content"]) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Breadcrumb>
          <li><Link href="/tenants">Tenants</Link></li>
          <li><span aria-current="page">{tenant.name}</span></li>
        </Breadcrumb>
        <PageHeader
          title={tenant.name}
          description={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <StateLabel text={s.text} tone={s.tone} />
              <span>
                <span className="font-mono text-sm">{tenant.slug}</span> · created {c.day(tenant.createdAt)}
              </span>
              {/* TEN-07: its own item, not a third part of the line above (do-not-do.md). Only when the moment was recorded (0085). */}
              {tenant.status === "active" && tenant.wentLiveAt && <span>Live since {c.day(tenant.wentLiveAt)}</span>}
            </span>
          }
          actions={
            tenant.status === "active" && (
              <Link href={`/break-glass?tenant=${tenant.id}`} className="btn">
                <Lock aria-hidden />
                Request access
              </Link>
            )
          }
        />
      </div>

      {tenant.status === "onboarding" && (
        <Card className="border-info/40">
          <CardBody className="gap-4">
            <div className="flex flex-col gap-1">
              <Heading level={2} size={5}>Finish setting up</Heading>
              <p className="text-secondary">Nobody can sign in until the agency is live.</p>
            </div>
            <ol className="flex flex-col gap-3">
              {[
                { done: hasApp, text: "Add the staff app address", detail: hasApp ? "Done" : "In Domains below, with App set to Staff app." },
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
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-3">
                {tenant.owners === 0 && <InviteOwnerDialog tenant={tenant} />}
                <GoLiveButton tenant={tenant} ready={hasApp && tenant.owners > 0} />
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/*
        Three layouts. Phone: one column, Status first (a request may wait on this operator), then the agency's set-up.
        Tablet (768 px): Status, Contract, People and Branding two across, then Domains at full width and Features
        beside Where the data lives. Desktop (1024 px): the set-up on the left and a side column. Wide (1536 px):
        Domains across the top of the left side, Features and Where the data lives two across under it.
        Below 1024 px both columns dissolve into one grid (max-lg:contents), so the order classes place each card.
      */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6 max-lg:contents 2xl:grid 2xl:grid-cols-2 2xl:items-start">
          <Section title="Domains" className="order-2 md:order-5 md:col-span-2 lg:order-none" action={isAdmin && <AddDomainDialog tenant={tenant} first={!hasApp} />}>
            {tenant.domains.length ? (
              <div className="@container -mx-6">
                <Table size="sm" stack="xl">
                  <caption className="sr-only">Addresses for {tenant.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Domain</th>
                      <th scope="col">App</th>
                      <th scope="col">DNS</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tenant.domains.map((d) => (
                      <tr key={d.id}>
                        <th scope="row" className="font-normal">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm break-all">{d.host}</span>
                            {d.isPrimary && tenant.domains.filter((x) => x.kind === d.kind).length > 1 && <Badge size="sm" variant="soft">Main</Badge>}
                          </span>
                        </th>
                        {/* Stacked on a phone: the app on its own line, then DNS with the buttons beside it. */}
                        <td data-label="App" className={STACK_LINE}>{domainKind[d.kind]}</td>
                        <td data-label="DNS">
                          {d.verifiedAt ? <StateLabel text="Verified" tone="ok" /> : <StateLabel text="Not pointed" tone="warning" />}
                        </td>
                        <td className="w-px text-end whitespace-nowrap">
                          <DomainActions domain={d} canEdit={isAdmin} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                {/* TEN-02: said here, not on the Tenants list. */}
                {!tenant.customDomain && <p className="mt-2 px-6 text-sm text-secondary">Custom domain not set: every address is a name under Tendline's.</p>}
              </div>
            ) : (
              <p className="text-secondary">No addresses yet. Add the staff app address first: it is where the Owner signs in.</p>
            )}
          </Section>

          <Section title="Features" className="order-3 md:order-6 lg:order-none" action={isAdmin ? <span className="text-sm text-secondary">Changes apply at once</span> : undefined}>
            <div className="flex flex-col">
              {TENANT_FLAGS.map((f) => (
                <FlagSwitch key={f} tenantId={tenant.id} flag={f} on={tenant.flags[f]} disabled={!isAdmin} noProvider={tenant.noProvider.includes(f)} />
              ))}
            </div>
            {!isAdmin && <p className="text-sm text-secondary">Only a platform admin can turn add-ons on or off.</p>}
          </Section>

          <Section title="Where the data lives" className="order-4 md:order-7 lg:order-none">
            {tenant.movingSince && (
              <Alert color="warning" variant="soft" className="mb-3">
                <AlertContent>
                  <AlertDescription>{t.moving.now(c.time(tenant.movingSince))}</AlertDescription>
                </AlertContent>
              </Alert>
            )}
            {/* Label above value: the values are sentences, which read badly right-aligned in a narrow column. */}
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
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-6 max-lg:contents">
          <Section title="Status" className="order-1 lg:order-none">
            <div className="flex flex-col gap-3">
              <p className="text-sm text-secondary">
                {tenant.status === "suspended"
                  ? "Nobody can sign in. Records are kept. Resuming needs a second operator."
                  : tenant.status === "active"
                    ? "Suspending signs everyone out and stops scheduled work. Data is kept. A second operator must approve it."
                    : "Not live yet. Finish setting up above."}
              </p>
              {open ? (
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
                    endTitle=""
                  />
                  {open.requestedBy.id === me.id && <p className="text-sm text-secondary">A second platform admin approves or declines it.</p>}
                </div>
              ) : (tenant.status === "active" || tenant.status === "suspended") &&
                (isAdmin ? (
                  <div>
                    <AskDialog tenant={tenant} kind={tenant.status === "active" ? "suspend" : "resume"} />
                  </div>
                ) : (
                  <p className="text-sm text-secondary">Only a platform admin can ask for this.</p>
                ))}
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
            </div>
          </Section>

          <Section title="Contract" className="order-5 md:order-2 lg:order-none" action={isAdmin && <EditTenantDialog tenant={tenant} />}>
            <MetadataList>
              <MetadataItem label="Plan">{tenant.plan ?? <span className="text-secondary">Not set</span>}</MetadataItem>
              <MetadataItem label="Language">{language[tenant.defaultLanguage]}</MetadataItem>
              <MetadataItem label="Time zone">{(t.timeZone as Record<string, string>)[tenant.timeZone] ?? tenant.timeZone}</MetadataItem>
            </MetadataList>
          </Section>

          <Section title="People" className="order-6 md:order-3 lg:order-none">
            <MetadataList>
              <MetadataItem label="Owners">{num(tenant.owners)}</MetadataItem>
              <MetadataItem label="Active staff">{num(tenant.activeStaff)}</MetadataItem>
              <MetadataItem label="Active clients">{num(tenant.activeClients)}</MetadataItem>
              <MetadataItem label="Last sign-in">{tenant.lastActivity ? c.ago(tenant.lastActivity) : <span className="text-secondary">None yet</span>}</MetadataItem>
            </MetadataList>
            {isAdmin && tenant.status !== "onboarding" && <div><InviteOwnerDialog tenant={tenant} /></div>}
          </Section>

          <Section title="Branding" className="order-7 md:order-4 lg:order-none">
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
            <p className="text-sm text-secondary">The agency edits its own branding in its Settings. Shown here read-only.</p>
          </Section>
        </div>
      </div>
    </div>
  );
}
