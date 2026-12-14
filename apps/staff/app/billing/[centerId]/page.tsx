import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Breadcrumb,
  Card,
  CardBody,
  EmptyState,
  Heading,
  Input,
  Stat,
  StatDesc,
  StatTitle,
  StatValue,
  Stats,
  Table,
} from "@wizeworks/silicaui-react";
import type { StaffWords, StaffFormat } from "@tendline/i18n";
import { WORKSHEET_VIEWS, type HeldLine, type Worksheet, type WorksheetLineOut, type WorksheetView } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Clock, Download, Lock, Receipt, Search } from "@tendline/ui/icons";
import { StatusTabs } from "@/components/status-tabs";
import { centerState } from "@/lib/billing";
import { dollars } from "@/lib/format";
import { getWorksheet } from "../data";
import { EnterDialog, PaymentDialog } from "../dialogs";
import { HeldList } from "../held-list";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.sheet.title };
}

const dayNumber = (iso: string) => Number(iso.slice(8, 10));

/** A line or held visit matches when the search is in the client's name, their UCI or the authorization number. */
function matches(needle: string, client: { firstName: string; lastName: string; uci?: string | null }, authorization: string): boolean {
  if (!needle) return true;
  const hay = [`${client.firstName} ${client.lastName}`, `${client.lastName}, ${client.firstName}`, client.uci ?? "", authorization];
  return hay.some((h) => h.toLowerCase().includes(needle));
}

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
      <Alert color={short > 0 ? "warning" : "success"} variant="soft">
        {short > 0 ? <AlertTriangle aria-hidden /> : <CircleCheck aria-hidden />}
        <AlertContent>
          <AlertTitle>{s.paid(dollars(i.paidCents), f.dateShort(i.paidOn!), short > 0 ? dollars(short) : null)}</AlertTitle>
          <AlertDescription>
            {i.paymentNote ? `${i.paymentNote}${/[.!?]$/.test(i.paymentNote) ? "" : "."} ` : ""}
            {s.enteredOn(f.dateShort(i.enteredOn), i.enteredBy)}. {s.locked}
          </AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (i) {
    return (
      <Alert variant="soft">
        <Lock aria-hidden />
        <AlertContent>
          <AlertTitle>{s.enteredOn(f.dateShort(i.enteredOn), i.enteredBy)}</AlertTitle>
          <AlertDescription>{s.recordWhen(portal)}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!w.monthOver) {
    return (
      <Alert color="info" variant="soft">
        <Clock aria-hidden />
        <AlertContent>
          <AlertTitle>{s.stillOpen(f.month(w.month))}</AlertTitle>
          <AlertDescription>{s.stillOpenText}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (!w.lines.length) return null;
  return (
    <Alert color={w.held.length ? "warning" : "info"} variant="soft">
      {w.held.length ? <AlertTriangle aria-hidden /> : <Receipt aria-hidden />}
      <AlertContent>
        <AlertTitle>{s.ready(portal)}</AlertTitle>
        <AlertDescription>
          {w.held.length ? s.fixHeld(w.held.length) : ""}
          {s.typeLines}
        </AlertDescription>
      </AlertContent>
    </Alert>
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
  const back = w.month === w.today.slice(0, 7) ? "/billing" : `/billing?month=${w.month}`;
  const state = centerState({ center: w.center, state: w.state, lines: w.totals.lines, held: w.held.length, units: w.totals.units, amountCents: w.totals.amountCents, invoice: w.invoice }, lang);
  const summary = s.summary(w.totals.lines, f.number(w.totals.units, 2), dollars(w.totals.amountCents));
  // PLAT-01: only Billing and Operations enter a month and record its payment. The Owner reads the worksheet.
  const canEnter = can.billing && !w.invoice && w.monthOver && w.lines.length > 0;
  const month = f.month(w.month);
  const view: WorksheetView = WORKSHEET_VIEWS.find((v) => v === raw.view) ?? "lines";
  const q = (raw.q ?? "").trim().slice(0, 80);
  const needle = q.toLowerCase();
  const lines = w.lines.filter((l) => matches(needle, l.client, l.authorization.number));
  const held: HeldLine[] = w.held.filter((h) => matches(needle, h.client, h.authorization.number));
  const shown = q
    ? { units: lines.reduce((n, l) => n + l.units, 0), amountCents: lines.reduce((n, l) => n + l.amountCents, 0) }
    : { units: w.totals.units, amountCents: w.totals.amountCents };
  const viewHref = (v: WorksheetView, withSearch = true) => {
    const p = new URLSearchParams();
    if (raw.month) p.set("month", w.month);
    if (v !== "lines") p.set("view", v);
    if (withSearch && q) p.set("q", q);
    return `/billing/${w.center.id}${p.size ? `?${p}` : ""}`;
  };
  const noMatch = (
    <Card>
      <CardBody>
        <EmptyState
          icon={<Search aria-hidden />}
          title={s.noMatch}
          description={s.noMatchText}
          actions={<Link href={viewHref(view, false)} className="btn">{s.clearSearch}</Link>}
        />
      </CardBody>
    </Card>
  );
  const heldCard = (
    <Card id="held">
      <CardBody className="gap-2">
        <Heading level={2} size={5}>{t.office.billing.heldTitle(held.length)}</Heading>
        <HeldList items={held} names="full" />
      </CardBody>
    </Card>
  );

  return (
    <article aria-labelledby="sheet-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href={back}>{f.label(month)}</Link></li>
        <li><span aria-current="page">{w.center.shortName ?? w.center.name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 id="sheet-title">{w.center.name}</h1>
          <p className="text-secondary">{s.worksheet(month, summary)}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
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
          {canEnter && (
            <EnterDialog centerId={w.center.id} month={w.month} label={`${w.center.shortName ?? w.center.name} ${month}`} summary={summary} today={w.today} held={w.held.length} />
          )}
          {can.billing && w.invoice && <PaymentDialog centerId={w.center.id} month={w.month} invoice={w.invoice} today={w.today} />}
        </div>
      </header>

      <StatusAlert w={w} t={t} f={f} />

      {!w.center.layoutChecked && !w.invoice && (
        <Alert color="warning" variant="soft">
          <AlertTriangle aria-hidden />
          <AlertContent>
            <AlertTitle>{s.notChecked(w.center.shortName ?? w.center.name)}</AlertTitle>
            <AlertDescription>
              {s.compare}{" "}
              <Link href={`/settings/regional-centers/${w.center.id}`} className="link font-semibold">{s.centerSettings}</Link>.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {w.center.ebillingNotes && (
        <p className="text-sm text-secondary">
          <span className="font-semibold text-base-content">{s.portalNotes}</span>
          {w.center.ebillingNotes}
        </p>
      )}

      {(w.lines.length > 0 || w.held.length > 0) && (
        <>
          <Stats aria-label={s.stats.label} className="grid w-full grid-cols-2 bg-base-100 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr [&_.stat-value]:max-sm:text-2xl [&_.stat]:max-sm:px-4">
            <Stat>
              <StatTitle>{s.stats.lines}</StatTitle>
              <StatValue className="tabular-nums">
                <Link href={viewHref("lines", false)} className="link link-hover">{w.totals.lines}</Link>
              </StatValue>
              <StatDesc>{s.stats.linesDesc}</StatDesc>
            </Stat>
            <Stat>
              <StatTitle>{s.stats.units}</StatTitle>
              <StatValue className="tabular-nums">{f.number(w.totals.units, 2)}</StatValue>
              <StatDesc>{s.stats.inMonth(month)}</StatDesc>
            </Stat>
            <Stat>
              <StatTitle>{t.office.billing.amount}</StatTitle>
              <StatValue className="tabular-nums">{dollars(w.totals.amountCents)}</StatValue>
              <StatDesc>{s.stats.inMonth(month)}</StatDesc>
            </Stat>
            <Stat>
              <StatTitle>{s.stats.held}</StatTitle>
              <StatValue className={w.held.length ? "text-warning tabular-nums" : "tabular-nums"}>
                <Link href={viewHref("held", false)} className="link link-hover">{w.held.length}</Link>
              </StatValue>
              <StatDesc>{s.stats.heldDesc(w.held.length)}</StatDesc>
            </Stat>
          </Stats>

          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <StatusTabs
              label={s.views.label}
              tabs={[
                { label: s.views.lines, href: viewHref("lines"), count: lines.length, current: view === "lines" },
                { label: s.views.held, href: viewHref("held"), count: held.length, current: view === "held" },
                { label: s.views.codes, href: viewHref("codes"), current: view === "codes" },
              ]}
            />
            <form role="search" action={`/billing/${w.center.id}`} className="relative w-full sm:w-72">
              {raw.month && <input type="hidden" name="month" value={w.month} />}
              {view !== "lines" && <input type="hidden" name="view" value={view} />}
              <label htmlFor="sheet-q" className="sr-only">{s.search}</label>
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
              <Input id="sheet-q" name="q" type="search" defaultValue={q} placeholder={s.search} className="w-full pl-9" enterKeyHint="search" />
            </form>
          </div>
        </>
      )}

      {view === "held" ? (
        held.length ? heldCard : q ? noMatch : <p className="text-secondary">{s.noHeld}</p>
      ) : view === "codes" ? (
        lines.length ? (
          <Card className="@container">
            <Table size="sm" stack="md">
              <caption className="sr-only">{s.views.codes}</caption>
              <thead>
                <tr>
                  <th scope="col">{s.codeCol}</th>
                  <th scope="col" className="text-end">{s.linesCol}</th>
                  <th scope="col" className="text-end">{t.office.billing.units}</th>
                  <th scope="col" className="text-end">{t.office.billing.amount}</th>
                </tr>
              </thead>
              <tbody>
                {byCode(lines).map((g) => (
                  <tr key={g.code}>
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
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{q ? s.shownTotal : s.total}</th>
                  <td data-label={s.linesCol} className="text-end tabular-nums">{lines.length}</td>
                  <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(shown.units, 2)}</td>
                  <td data-label={t.office.billing.amount} className="text-end tabular-nums">{dollars(shown.amountCents)}</td>
                </tr>
              </tfoot>
            </Table>
          </Card>
        ) : q ? (
          noMatch
        ) : null
      ) : lines.length ? (
        <Card className="@container">
          <Table size="sm" stack="lg">
            <caption className="sr-only">{s.caption(month, state.text)}</caption>
            <thead>
              <tr>
                <th scope="col">{s.client}</th>
                <th scope="col">{s.authorization}</th>
                <th scope="col">{s.dayUnits}</th>
                <th scope="col" className="text-end">{t.office.billing.units}</th>
                <th scope="col" className="hidden text-end @4xl:table-cell">{s.rate}</th>
                <th scope="col" className="text-end">{t.office.billing.amount}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.authorization.id}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/clients/${l.client.id}`} className="link link-hover font-semibold">
                        {l.client.lastName}, {l.client.firstName}
                      </Link>
                      <span className="text-sm text-secondary">
                        UCI <span className="font-mono">{l.client.uci ?? s.uciMissing}</span>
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
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{q ? s.shownTotal : s.total}</th>
                <td className="@max-lg:hidden" />
                <td className="@max-lg:hidden" />
                <td data-label={t.office.billing.units} className="text-end tabular-nums">{f.number(shown.units, 2)}</td>
                <td className="hidden @4xl:table-cell" />
                <td data-label={t.office.billing.amount} className="text-end tabular-nums">{dollars(shown.amountCents)}</td>
              </tr>
            </tfoot>
          </Table>
        </Card>
      ) : q && w.lines.length ? (
        noMatch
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

      {view === "lines" && held.length > 0 && heldCard}
    </article>
  );
}
