import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { AUTH_ENDING_ALERT_DAYS, listsAuthorizations, roleCan, type AuthorizationDetail } from "@tendline/contracts";
import { ShieldCheck } from "@tendline/ui/icons";
import { PageNote } from "@tendline/ui/page-note";
import { SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { ChangeTermsDialog, RenewalDayDialog, RenewalRequestDialog } from "@/app/individuals/dialogs";
import { getRenewalDraft } from "@/app/individuals/data";
import { statusText, TONE } from "@/app/individuals/[id]/renewal-panel";
import { StateLabel } from "@/components/state-label";
import { leftText } from "@/components/units-left";
import { ViewPanel } from "@/components/view-panel";
import { fullName } from "@/lib/clients";
import { daysUntil } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { openLogHref } from "@/lib/service-logs";
import { currentUser } from "@/lib/session";
import { stageState } from "@/lib/visits";
import { authorizationPage, centerName, LIST, markState } from "../authorizations";
import { getAuthorization } from "../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.authorizations.title };
}

/** AUTH-08 (D-171): one authorization beside the list: what is left, its facts, its visits, and the next step. The address holds only its id. */
export default async function AuthorizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const roles = (await currentUser())?.roles ?? [];
  const [one, can, { t, f }] = await Promise.all([listsAuthorizations(roles) ? getAuthorization(id) : null, rights(), getWords()]);
  const w = t.authorizations;
  if (!one) {
    return (
      <ViewPanel path={authorizationPage(id)} back={LIST} title={w.one.notFound}>
        <SidePanelBody>
          <EmptyState icon={<ShieldCheck aria-hidden />} title={w.one.notFound} description={w.one.notFoundText} />
        </SidePanelBody>
      </ViewPanel>
    );
  }
  const { row, authorization: a, today, visits } = one;
  const state = markState(row, today, t);
  const center = centerName(row.center);
  const tab = `/individuals/${row.client.id}/authorizations`;
  const request = a.renewalRequests[0];
  const canWrite = can.authorizations && row.open && !one.discharged;
  const days = daysUntil(a.endDate, today);
  const nobodyAsked = (row.ending || row.low) && row.status !== "renewal_requested" && !request;
  return (
    <ViewPanel
      key={id}
      path={authorizationPage(id)}
      back={LIST}
      title={fullName(row.client)}
      badge={<StateLabel text={state.text} tone={state.tone} />}
      sub={`${row.service.name}, ${a.number}`}
    >
      <SidePanelBody>
        {nobodyAsked && (
          <PageNote color="warning">
            <div className="flex flex-col">
              <strong className="font-semibold">{!row.ending || days > AUTH_ENDING_ALERT_DAYS ? w.one.runsLow : days === 0 ? w.one.endsToday : w.one.endsIn(days)}</strong>
              <span>{canWrite ? `${w.one.nobodyAsked} ${w.one.writeIt}` : w.one.nobodyAsked}</span>
            </div>
          </PageNote>
        )}
        <UnitsCard one={one} />
        <SidePanelSection first title={w.one.details}>
          <SidePanelRows
            rows={[
              { label: w.service, value: a.service.name },
              { label: w.one.number, value: <span className="font-mono">{a.number}</span> },
              { label: w.one.code, value: <span className="font-mono">{a.service.subCode ? `${a.service.serviceCode}-${a.service.subCode}` : a.service.serviceCode}</span> },
              ...(a.service.vendorNumber ? [{ label: w.one.vendor, value: <span className="font-mono">{a.service.vendorNumber}</span> }] : []),
              // D-179: a community partner pays for this service.
              ...(a.service.partner ? [{ label: t.office.services.whoPays, value: <Link href={`/community-partners/${a.service.partner.id}`} className="link link-primary font-semibold">{a.service.partner.name}</Link> }] : []),
              { label: w.center, value: roleCan(roles, "settings", "read") ? <Link href={`/regional-centers/${row.center.id}`} className="link link-primary font-semibold" title={row.center.name}>{center}</Link> : <span title={row.center.name}>{center}</span> },
              { label: w.one.dates, value: w.one.range(f.date(a.startDate), f.date(a.endDate)) },
              { label: t.clients.field.bcba, value: row.bcba?.name ?? w.one.noBcba },
            ]}
          />
        </SidePanelSection>
        {request && (
          <SidePanelSection title={w.one.renewal} action={<Link href={`${tab}#renewal-${a.id}`} className="link link-primary text-sm font-semibold">{w.one.seeRequest}</Link>}>
            <SidePanelRows
              rows={[
                { label: t.clients.renewal.status, value: <StateLabel text={await statusText(request)} tone={TONE[request.status]} /> },
                { label: t.clients.renewal.askFor, value: t.clients.renewal.askValue(f.units(request.units, a.service.unit), f.dateShort(request.startDate), f.dateShort(request.endDate)) },
              ]}
            />
          </SidePanelSection>
        )}
        {visits && <Visits one={one} total={visits.total} />}
      </SidePanelBody>
      <SidePanelFoot start={<Link href={tab} className="btn">{w.one.individual}</Link>}>
        {canWrite && <ChangeTermsDialog clientId={row.client.id} auth={a} full />}
        {canWrite && <NextStep one={one} center={center} />}
      </SidePanelFoot>
    </ViewPanel>
  );
}

/** AUTH-06: write the request, then say it was sent, then say what the center answered. */
async function NextStep({ one: { row, authorization: a }, center }: { one: AuthorizationDetail; center: string }) {
  const { t } = await getWords();
  const clientId = row.client.id;
  const request = a.renewalRequests[0];
  if (request?.status === "draft") return <RenewalDayDialog clientId={clientId} authId={a.id} requestId={request.id} step="sent" center={center} />;
  if (request?.status === "sent") return <RenewalDayDialog clientId={clientId} authId={a.id} requestId={request.id} step="answered" center={center} />;
  const start = await getRenewalDraft(clientId, a.id);
  return <RenewalRequestDialog clientId={clientId} auth={a} center={center} draft={null} start={start} label={request ? t.clients.renewal.writeNew : t.authorizations.one.write} primary={row.status !== "renewal_requested"} />;
}

/** AUTH-03: what is left, and how much of that visits already hold. */
async function UnitsCard({ one: { authorization: a, row, unitsBooked } }: { one: AuthorizationDetail }) {
  const { t, f } = await getWords();
  const w = t.authorizations.one;
  const { text, of, over } = leftText(row, t, f);
  const free = a.unitsApproved - a.unitsUsed - unitsBooked;
  const n = (x: number) => f.number(x, 2);
  const wide = (x: number) => ({ width: `${Math.min(100, (Math.max(0, x) / Math.max(a.unitsApproved, a.unitsUsed + unitsBooked)) * 100)}%` });
  const parts = [
    { key: "used", text: w.used(n(a.unitsUsed)), units: a.unitsUsed, color: "bg-primary" },
    { key: "booked", text: w.booked(n(unitsBooked)), units: unitsBooked, color: "bg-primary/35" },
    { key: "free", text: w.free(n(Math.max(0, free))), units: free, color: "bg-base-300" },
  ];
  return (
    <Card>
      <CardBody className="gap-3">
        <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className={`text-2xl font-semibold ${over ? "text-error" : row.low ? "text-warning" : ""}`}>{text}</span>
          <span className="text-secondary">{of}</span>
        </p>
        <span aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {parts.filter((p) => p.units > 0).map((p) => <span key={p.key} className={p.color} style={wide(p.units)} />)}
        </span>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
          {parts.map((p) => (
            <li key={p.key} className="flex items-center gap-1.5">
              <span aria-hidden className={`size-2.5 rounded-selector ${p.color}`} />
              {p.text}
            </li>
          ))}
        </ul>
        {free < 0 && !over && <p className="text-sm font-semibold text-warning">{w.bookedOver(n(-free))}</p>}
        {a.unitsApproved < a.unitsAuthorized && <p className="text-sm text-secondary tabular-nums">{w.approvedOf(n(a.unitsApproved), n(a.unitsAuthorized))}</p>}
      </CardBody>
    </Card>
  );
}

/** The newest visits under it. The rest are with the individual's other visits. */
async function Visits({ one: { row, visits }, total }: { one: AuthorizationDetail; total: number }) {
  const { lang, t, f } = await getWords();
  const w = t.authorizations.one;
  return (
    <SidePanelSection title={w.visits} action={total > 0 && <Link href={`/individuals/${row.client.id}/service-logs`} className="link link-primary text-sm font-semibold">{w.allVisits}</Link>}>
      {total ? (
        <Card>
          <List>
            {visits!.newest.map((v) => {
              const state = stageState(v, lang);
              return (
                <ListRow key={v.id} className="items-center gap-4 px-4 py-2.5">
                  <Link href={openLogHref(v.id)} scroll={false} className="link link-hover min-w-24 font-semibold tabular-nums">{f.dateShort(v.start.day)}</Link>
                  <span className="flex-1 text-secondary tabular-nums">{f.units(v.units, row.service.unit)}</span>
                  <StateLabel text={state.text} tone={state.tone} booked={state.booked} />
                </ListRow>
              );
            })}
          </List>
        </Card>
      ) : (
        <p className="text-secondary">{w.noVisits}</p>
      )}
    </SidePanelSection>
  );
}
