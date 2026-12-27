import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListRows, ListTiles, SortHead, ViewMenu } from "@/components/list-parts";
import type { StaffWords, StaffFormat } from "@tendline/i18n";
import { WORKSHEET_VIEWS, listSort, sortRows, type HeldLine, type Worksheet, type WorksheetLineOut, type WorksheetView } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Receipt, Search } from "@tendline/ui/icons";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { PageCrumbs, RecordHeader, RecordSection } from "@/components/record-parts";
import { centerState, monthTabs, previousMonthOf } from "@/lib/billing";
import { dollars, tileDollars } from "@/lib/format";
import { getWorksheet } from "../data";
import { EnterDialog, PaymentDialog } from "../dialogs";
import { HeldList } from "../held-list";
import { ShownTotals } from "./shown-totals";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.sheet.title };
}

const dayNumber = (iso: string) => Number(iso.slice(8, 10));

/** What the search reads in a line or a held visit: the individual's name, their UCI and the authorization number. */
const findIn = (client: { firstName: string; lastName: string; uci?: string | null }, authorization: string) => `${client.firstName} ${client.lastName} ${client.uci ?? ""} ${authorization}`;

/** D-159: "sheet" is the order the center's own invoice has, which the API gives. */
const SORTS = ["sheet", "client", "units", "amount"] as const; // slop-ok: the columns of this one table
const SORT_START = "sheet";
const CODE_SORTS = ["code", "lines", "units", "amount"] as const; // slop-ok: the columns of this one table
const CODE_START = "code";

/** BILL-01: the lines added up by service code, in the order eBilling lists them. */
function byCode(lines: WorksheetLineOut[]) {
  const groups = new Map<string, { code: string; name: string; lines: number; units: number; amountCents: number }>();
  for (const l of lines) {
    const code = `${l.service.serviceCode}${l.service.subCode ? `-${l.service.subCode}` : ""}`;
    const g = groups.get(code) ?? { code, name: l.service.name, lines: 0, units: 0, amountCents: 0 };
    g.lines += 1;
    g.units += l.units;
    g.amountCents += l.amountCents;
    groups.set(code, g);
  }
  return [...groups.values()].sort((a, b) => a.code.localeCompare(b.code));
}

/** What the month needs next, in one box above the lines. */
function StatusAlert({ w, t, f }: { w: Worksheet; t: StaffWords; f: StaffFormat }) {
  const s = t.office.sheet;
  const i = w.invoice;
  const portal = w.center.shortName ?? w.center.name;
  if (i?.paidCents != null) {
    const short = i.amountCents - i.paidCents;
    return (
      <PageNote color={short > 0 ? "warning" : "success"}>
        {short > 0 ? <AlertTriangle aria-hidden /> : <CircleCheck aria-hidden />}
        <AlertContent>
          <AlertTitle>{s.paid(dollars(i.paidCents), f.dateShort(i.paidOn!), short > 0 ? dollars(short) : null)}</AlertTitle>
          <AlertDescription>
            {i.paymentNote ? `${i.paymentNote}${/[.!?]$/.test(i.paymentNote) ? "" : "."} ` : ""}
            {s.enteredOn(f.dateShort(i.enteredOn), i.enteredBy)}. {s.locked}
          </AlertDescription>
        </AlertContent>
      </PageNote>
    );
  }
  if (i) {
    return (
      <PageNote icon={<Lock aria-hidden />}>
        <AlertContent>
          <AlertTitle>{s.enteredOn(f.dateShort(i.enteredOn), i.enteredBy)}</AlertTitle>
          <AlertDescription>{s.recordWhen(portal)}</AlertDescription>
        </AlertContent>
      </PageNote>
    );
  }
  if (!w.monthOver) {
    return (
      <PageNote color="info" icon={<Clock aria-hidden />}>
        <AlertContent>
          <AlertTitle>{s.stillOpen(f.month(w.month))}</AlertTitle>
          <AlertDescription>{s.stillOpenText}</AlertDescription>
        </AlertContent>
      </PageNote>
    );
  }
  if (!w.lines.length) return null;
  return (
    <PageNote color={w.held.length ? "warning" : "info"}>
      {w.held.length ? <AlertTriangle aria-hidden /> : <Receipt aria-hidden />}
      <AlertContent>
        <AlertTitle>{s.ready(portal)}</AlertTitle>
        <AlertDescription>
          {w.held.length ? s.fixHeld(w.held.length) : ""}
          {s.typeLines}
        </AlertDescription>
      </AlertContent>
    </PageNote>
  );
}

/** BILL-02: the days of a line, each linked to the visit behind it. eBilling asks for units by day. */
function Days({ line, t, f }: { line: WorksheetLineOut; t: StaffWords; f: StaffFormat }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
        {line.days.map((d) => {
          const visit = line.visits.find((v) => v.day === d.day);
          // "7 (8)": the day of the month, then its units, as the column heading says.
          const label = `${dayNumber(d.day)} (${f.number(d.units, 2)})`;
          return visit ? (
            <Link key={d.day} href={`/visits/${visit.id}`} className="link link-hover whitespace-nowrap" aria-label={t.office.sheet.openVisit(f.dateShort(d.day), f.units(d.units, "15min"))}>
              {label}
            </Link>
          ) : (
            <span key={d.day} className="whitespace-nowrap">{label}</span>
          );
        })}
      </span>
      {line.duplicateDays.map((d) => (
        <span key={d} className="flex items-start gap-1.5 text-sm text-warning">
          <AlertTriangle aria-hidden className="mt-0.5 size-3.5 flex-none text-warning" />
          {t.office.sheet.overlap(f.dateShort(d))}
        </span>
      ))}
    </span>
  );
}

/** BILL-01, BILL-02, BILL-05, BILL-06: one center's month, line by line, as it is typed into eBilling. */
export default async function WorksheetPage({ params, searchParams }: { params: Promise<{ centerId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ centerId }, raw, can] = await Promise.all([params, searchParams, rights()]);
  const { lang, t, f } = await getWords();
  const s = t.office.sheet;
  const w = await getWorksheet(centerId, raw.month);
  if (!w) notFound();
  const state = centerState({ center: w.center, state: w.state, lines: w.totals.lines, held: w.held.length, units: w.totals.units, amountCents: w.totals.amountCents, invoice: w.invoice }, lang);
  const summary = s.summary(w.totals.lines, f.number(w.totals.units, 2), dollars(w.totals.amountCents));
  // PLAT-01: only Billing and Operations enter a month and record its payment. The Owner reads the worksheet.
  const canEnter = can.billing && !w.invoice && w.monthOver && w.lines.length > 0;
  const month = f.month(w.month);
  const view: WorksheetView = WORKSHEET_VIEWS.find((v) => v === raw.view) ?? "lines";
  const held: HeldLine[] = w.held;
  const lines = sortRows(w.lines, listSort(raw.sort, SORTS, SORT_START), {
    sheet: (l) => w.lines.indexOf(l),
    client: (l) => `${l.client.lastName} ${l.client.firstName}`,
    units: (l) => l.units,
    amount: (l) => l.amountCents,
  });
  const codes = sortRows(byCode(w.lines), listSort(raw.sort, CODE_SORTS, CODE_START), { code: (g) => g.code, lines: (g) => g.lines, units: (g) => g.units, amount: (g) => g.amountCents });
  const amounts = {
    units: { key: "units", label: t.office.billing.units, holds: "number" },
    amount: { key: "amount", label: t.office.billing.amount, holds: "number" },
  } satisfies Record<string, SortColumn>;
  const client: SortColumn = { key: "client", label: s.client, holds: "text" };
  const code: SortColumn = { key: "code", label: s.codeCol, holds: "text" };
  const count: SortColumn = { key: "lines", label: s.linesCol, holds: "number" };
  const viewHref = (v: WorksheetView) => {
    const p = new URLSearchParams();
    if (raw.month) p.set("month", w.month);
    if (v !== "lines") p.set("view", v);
    return `/billing/${w.center.id}${p.size ? `?${p}` : ""}`;
  };
  const current = w.today.slice(0, 7);
  const to = (m: string) => ({ month: m === current ? "" : m });
  const months = monthTabs(current, 6);
  const after = months[months.indexOf(w.month) - 1];
  const noMatch = (
    <Card>
      <CardBody>
        <EmptyState icon={<Search aria-hidden />} title={s.noMatch} description={s.noMatchText} />
      </CardBody>
    </Card>
  );
  const heldCard = (
    <RecordSection id="held" title={t.office.billing.heldTitle(held.length)}>
      <CardBody className="gap-2">
        <HeldList items={held} names="full" />
      </CardBody>
    </RecordSection>
  );

  return (
    <article aria-labelledby="sheet-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.billing.title, href: "/billing" }, { label: `${w.center.shortName ?? w.center.name}, ${f.label(month)}` }]} />

      {/* D-131: the record header; the worksheet table takes the full width, so there is no side column. */}
      <RecordHeader
        titleId="sheet-title"
        title={w.center.name}
        badge={<StateLabel text={state.text} tone={state.tone} />}
        facts={s.worksheet(month, summary)}
        actions={
          <>
            {canEnter && (
              <EnterDialog centerId={w.center.id} month={w.month} label={`${w.center.shortName ?? w.center.name} ${month}`} summary={summary} today={w.today} held={w.held.length} />
            )}
            {can.billing && w.invoice && <PaymentDialog centerId={w.center.id} month={w.month} invoice={w.invoice} today={w.today} />}
            {w.lines.length > 0 && (
              <>
                {/* BILL-08: to keep, or to read from while typing it into eBilling. */}
                <a href={`/billing/${w.center.id}/file?month=${w.month}&format=xlsx`} className="btn" download aria-label={s.excel}>
                  <Download aria-hidden />
                  Excel
                </a>
                <a href={`/billing/${w.center.id}/file?month=${w.month}&format=pdf`} className="btn" download aria-label={s.pdf}>
                  <Download aria-hidden />
                  PDF
                </a>
              </>
            )}
          </>
        }
      />

      <StatusAlert w={w} t={t} f={f} />

      {!w.center.layoutChecked && !w.invoice && (
        <PageNote color="warning">
          <AlertContent>
            <AlertTitle>{s.notChecked(w.center.shortName ?? w.center.name)}</AlertTitle>
            <AlertDescription>
              {s.compare}{" "}
              <Link href={`/regional-centers/${w.center.id}?open=layout`} className="link font-semibold">{s.checkLayout}</Link>
            </AlertDescription>
          </AlertContent>
        </PageNote>
      )}

      {w.center.ebillingNotes && (
        <p className="text-sm text-secondary">
          <span className="font-semibold text-base-content">{s.portalNotes}</span>
          {w.center.ebillingNotes}
        </p>
      )}

      <ListSearch>
        <IndexList
          toolbar={
            <IndexFilters
              filters={[]}
              period={{
                label: t.office.billing.month,
                value: f.label(month),
                before: to(previousMonthOf(w.month)),
                ...(after ? { after: to(after) } : {}),
                choices: months.map((m) => ({ label: f.label(f.month(m)), changes: to(m), on: m === w.month })),
                ...(w.month === current ? {} : { reset: { month: "" } }),
              }}
              {...(view === "held" ? {} : { sorts: view === "codes" ? { columns: [code, count, amounts.units, amounts.amount], start: CODE_START } : { columns: [{ key: "sheet", label: s.sheetOrder, holds: "text" }, client, amounts.units, amounts.amount], start: SORT_START } })}
            >
              <ViewMenu label={s.views.label} value={s.views[view]} options={WORKSHEET_VIEWS.map((v) => ({ label: s.views[v], href: viewHref(v), on: v === view, ...(v === "codes" ? {} : { count: v === "held" ? held.length : lines.length }) }))} />
            </IndexFilters>
          }
          numbers={
            <ListTiles
              label={s.stats.label}
              tiles={[
                { key: "amount", label: t.office.billing.amount, value: tileDollars(w.totals.amountCents), sub: s.stats.inMonth(month), tone: "main", href: viewHref("lines"), on: view === "lines" },
                { key: "codes", label: s.stats.units, value: f.number(w.totals.units, 2), sub: s.views.codes, tone: "step", empty: !w.totals.units, href: viewHref("codes"), on: view === "codes" },
                { key: "held", label: s.stats.held, value: held.length, sub: s.stats.heldDesc(held.length), tone: "short", href: viewHref("held"), on: view === "held" },
              ]}
            />
          }
        >
      {view === "held" ? (
        held.length ? (
          <ListRows rows={held.map((h) => ({ id: `${h.visitId}-${h.reason}`, text: findIn(h.client, h.authorization.number) }))} empty={noMatch}>
            <Card>
              <CardBody>
                <HeldList items={held} names="full" />
              </CardBody>
            </Card>
          </ListRows>
        ) : (
          <Card>
            <CardBody>
              <p className="text-secondary">{s.noHeld}</p>
            </CardBody>
          </Card>
        )
      ) : view === "codes" && codes.length ? (
        <ListRows rows={codes.map((g) => ({ id: g.code, text: `${g.code} ${g.name}` }))} empty={noMatch}>
          <Card className="@container">
            <Table size="sm" stack="xl">
              <caption className="sr-only">{s.views.codes}</caption>
              <thead>
                <tr>
                  <SortHead column={code} start={CODE_START} />
                  <SortHead column={count} start={CODE_START} className="text-end" />
                  <SortHead column={amounts.units} start={CODE_START} className="text-end" />
                  <SortHead column={amounts.amount} start={CODE_START} className="text-end" />
                </tr>
              </thead>
              <tbody>
                {codes.map((g) => (
                  <RowShown key={g.code} id={g.code}>
                  <tr>
                    <th scope="row" className="font-normal">
                      <span className="flex flex-col gap-0.5">
                        <span className="font-mono font-semibold">{g.code}</span>
                        <span className="text-sm text-secondary">{g.name}</span>
                      </span>
                    </th>
                    <td data-label={s.linesCol} className="text-end tabular-nums">{g.lines}</td>
                    <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(g.units, 2)}</td>
                    <td data-label={t.office.billing.amount} className="text-end font-semibold tabular-nums">{dollars(g.amountCents)}</td>
                  </tr>
                  </RowShown>
                ))}
              </tbody>
              <ShownTotals rows={codes.map((g) => ({ text: `${g.code} ${g.name}`, lines: g.lines, units: g.units, amountCents: g.amountCents }))} codes />
            </Table>
          </Card>
        </ListRows>
      ) : lines.length ? (
        <ListRows rows={lines.map((l) => ({ id: l.authorization.id, text: findIn(l.client, l.authorization.number) }))} empty={noMatch}>
        <Card className="@container">
          <Table size="sm" stack="xl">
            <caption className="sr-only">{s.caption(month, state.text)}</caption>
            <thead>
              <tr>
                <SortHead column={client} start={SORT_START} />
                <th scope="col">{s.authorization}</th>
                <th scope="col">{s.dayUnits}</th>
                <SortHead column={amounts.units} start={SORT_START} className="text-end" />
                <th scope="col" className="hidden text-end @4xl:table-cell">{s.rate}</th>
                <SortHead column={amounts.amount} start={SORT_START} className="text-end" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <RowShown key={l.authorization.id} id={l.authorization.id}>
                <tr>
                  <th scope="row" className="font-normal">
                    <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={`${l.client.firstName} ${l.client.lastName}`} photoId={null} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <Link href={`/individuals/${l.client.id}`} className="link link-hover font-semibold">
                        {l.client.lastName}, {l.client.firstName}
                      </Link>
                      <span className="text-sm text-secondary">
                        UCI <span className="font-mono">{l.client.uci ?? s.uciMissing}</span>
                      </span>
                    </span>
                    </span>
                  </th>
                  <td data-label={s.authorization}>
                    <span className="flex flex-col gap-0.5">
                      <span className="font-mono">{l.authorization.number}</span>
                      <span className="text-sm">{l.service.name}</span>
                      <span className="text-sm text-secondary">
                        {s.code} {l.service.serviceCode}
                        {l.service.subCode ? `-${l.service.subCode}` : ""} · {s.vendor} <span className="font-mono">{l.service.vendorNumber}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label={s.dayUnits}><Days line={l} t={t} f={f} /></td>
                  <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(l.units, 2)}</td>
                  <td data-label={s.rate} className="hidden text-end tabular-nums @4xl:table-cell">{l.rateCents !== null ? dollars(l.rateCents) : s.rateChanged}</td>
                  <td data-label={t.office.billing.amount} className="text-end font-semibold tabular-nums">{dollars(l.amountCents)}</td>
                </tr>
                </RowShown>
              ))}
            </tbody>
            <ShownTotals rows={lines.map((l) => ({ text: findIn(l.client, l.authorization.number), lines: 1, units: l.units, amountCents: l.amountCents }))} />
          </Table>
        </Card>
        </ListRows>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Receipt aria-hidden />}
              title={s.nothing(month)}
              description={w.held.length ? s.allHeld : s.noVisits}
            />
          </CardBody>
        </Card>
      )}

        </IndexList>
      </ListSearch>

      {view === "lines" && held.length > 0 && heldCard}
    </article>
  );
}
