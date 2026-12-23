import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Card,
  CardBody,
  EmptyState,
  Stat,
  StatDesc,
  StatTitle,
  StatValue,
  Table,
  Timeline,
  TimelineEnd,
  TimelineItem,
  TimelineMiddle,
  TimelineStart,
} from "@wizeworks/silicaui-react";
import type { PrivateInvoiceDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Download, FileText, Lock, Receipt } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { Definitions } from "@/components/definitions";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { BASE, invoiceName, invoiceState, quantityText, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getInvoice, getReminder } from "../data";
import { EmailDialog, InvoiceMore, IssueDialog, LineDialog, MemoDialog, PaymentDialog, PaymentMore, ReminderDialog, RemoveLineButton, SessionsDialog } from "../dialogs";
import { historyOf } from "../history";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.invoice.title };
}

/** What just happened, from the redirect after issuing or emailing. */
function Flash({ i, raw, name, t }: { i: PrivateInvoiceDetail; raw: Record<string, string | undefined>; name: string; t: StaffWords }) {
  const w = t.office.invoice;
  const lower = name.toLowerCase();
  // Once paid or void, the advice from issuing no longer fits.
  const fresh = i.status === "issued";
  const shown = raw.reminded
    ? { tone: "success" as const, title: w.reminderSent, text: w.reminderWent(i.emails.findLast((e) => e.kind === "reminder")?.to ?? i.customer.email ?? "") }
    : !fresh && !raw.emailed
      ? null
      : raw.email === "failed"
      ? { tone: "warning" as const, title: w.issuedNotEmailed(lower), text: w.tryAgain }
      : raw.issued === "emailed"
        ? { tone: "success" as const, title: w.issuedEmailed(lower), text: `${w.wentTo(i.emailedTo!)} ${w.recordWhen}` }
        : raw.issued
          ? { tone: "success" as const, title: w.issued(lower), text: `${i.customer.email ? w.useEmail : w.downloadSend} ${w.recordWhen}` }
          : raw.emailed
            ? { tone: "success" as const, title: w.emailed, text: w.wentTo(i.emailedTo!) }
            : null;
  if (!shown) return null;
  return (
    <Alert color={shown.tone} variant="soft" role="status">
      {shown.tone === "success" ? <CircleCheck aria-hidden /> : <AlertTriangle aria-hidden />}
      <AlertContent>
        <AlertTitle>{shown.title}</AlertTitle>
        <AlertDescription>{shown.text}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** What the invoice needs next, when that is not plain from its state. */
function StatusAlert({ i, t, f }: { i: PrivateInvoiceDetail; t: StaffWords; f: StaffFormat }) {
  const w = t.office.invoice;
  if (i.status === "draft" && !i.rates.length) {
    return (
      <Alert color="warning" variant="soft">
        <AlertTriangle aria-hidden />
        <AlertContent>
          <AlertTitle>{w.noRates(i.customer.name)}</AlertTitle>
          <AlertDescription>
            {w.pricedAt}{" "}
            <Link href={`${BASE}/customers/${i.customer.id}`} className="link font-semibold">{w.addRate}</Link>{w.comeBack}
          </AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  // The numbers under the title say it is late and Send reminder is the next step; with no email to send to, a call is.
  if (i.overdue && !i.customer.email) {
    return (
      <Alert color="error" variant="soft">
        <AlertTriangle aria-hidden />
        <AlertContent>
          <AlertTitle>{w.overdueSince(f.date(i.dueOn!))}</AlertTitle>
          <AlertDescription>{w.followUp(i.customer.contactName)}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (i.status === "void") {
    return (
      <Alert variant="soft">
        <Lock aria-hidden />
        <AlertContent>
          <AlertTitle>{w.voidSince(f.date(i.voidedOn!))}</AlertTitle>
          <AlertDescription>{i.voidReason}. {w.nothingOwed}</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  return null;
}

/** D-109: what the invoice comes to, what has been paid and what is left. */
function InvoiceStats({ i, t, f }: { i: PrivateInvoiceDetail; t: StaffWords; f: StaffFormat }) {
  const w = t.office.invoice;
  const over = (i.paidCents ?? 0) - i.amountCents;
  return (
    <StatStrip label={w.payments}>
      <Stat>
        <StatTitle>{w.total}</StatTitle>
        <StatValue className="tabular-nums">{dollars(i.amountCents)}</StatValue>
        <StatDesc>{w.lineCount(i.lines.length)}</StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{w.paid}</StatTitle>
        <StatValue className="tabular-nums">{dollars(i.paidCents ?? 0)}</StatValue>
        <StatDesc>{i.payments.length ? t.office.privatePay.payments(i.payments.length) : w.noneYet}</StatDesc>
      </Stat>
      <Stat>
        <StatTitle>{w.short}</StatTitle>
        <StatValue className={`tabular-nums ${i.overdue ? "text-error" : ""}`}>{dollars(i.owedCents)}</StatValue>
        <StatDesc>{i.overdue ? t.shared.billing.daysLate(i.daysLate) : i.owedCents ? w.dueBy(f.dateShort(i.dueOn!)) : over > 0 ? w.paidOver(dollars(over)) : w.paidInFull}</StatDesc>
      </Stat>
    </StatStrip>
  );
}

/** D-109: each payment on its own line, so a second one never replaces the first; then what is left. */
function PaymentsCard({ i, name, edit, t, f }: { i: PrivateInvoiceDetail; name: string; edit: boolean; t: StaffWords; f: StaffFormat }) {
  const w = t.office.invoice;
  return (
    <RecordSection id="payments-title" title={w.payments} card={false}>
      <Card className="@container">
        {i.payments.length ? (
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.paymentsCaption(name.toLowerCase())}</caption>
            <thead>
              <tr>
                <th scope="col">{t.office.privatePay.date}</th>
                <th scope="col">{w.paymentNote}</th>
                <th scope="col" className="text-end">{t.office.billing.amount}</th>
                {edit && <th scope="col"><span className="sr-only">{t.common.more}</span></th>}
              </tr>
            </thead>
            <tbody>
              {i.payments.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="font-normal whitespace-nowrap">{f.dateShort(p.paidOn)}</th>
                  <td className="@max-xl:basis-full">
                    <span className="flex flex-col gap-0.5">
                      {p.note && <span>{p.note}</span>}
                      {p.recordedBy && <span className="text-sm text-secondary">{w.recordedBy(p.recordedBy)}</span>}
                    </span>
                  </td>
                  <td className="text-end font-semibold tabular-nums">{dollars(p.amountCents)}</td>
                  {edit && <td className="text-end"><PaymentMore invoice={i} payment={p} /></td>}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{w.short}</th>
                <td />
                <td className="text-end font-semibold tabular-nums">{dollars(i.owedCents)}</td>
                {edit && <td className="hidden @xl:table-cell" />}
              </tr>
            </tfoot>
          </Table>
        ) : (
          <CardBody>
            <p className="text-secondary">{w.paymentsNone}</p>
          </CardBody>
        )}
      </Card>
    </RecordSection>
  );
}

/** BILL-07: one private-pay invoice. A draft takes lines; an issued one is emailed, reminded, paid or voided. */
export default async function PrivateInvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw, can] = await Promise.all([params, searchParams, rights()]);
  const { lang, t, terms, f } = await getWords();
  const w = t.office.invoice;
  const i = await getInvoice(id);
  if (!i) notFound();
  const name = invoiceName(i, lang);
  const state = invoiceState(i, lang);
  const draft = i.status === "draft";
  const edit = can.billing;
  const pdf = `${BASE}/${i.id}/pdf`;
  const c = i.customer;
  const cityLine = [c.city, [c.state, c.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const live = i.status === "issued" || i.status === "paid";
  // Late, with an email to send to: the reminder leads and the rest goes behind More.
  const remind = edit && i.overdue && c.email !== null;
  const reminder = remind ? await getReminder(i.id) : null;
  const emailButton = live && edit && c.email !== null && !remind && !i.emailedTo;
  const issue = draft && edit && i.lines.length > 0;
  const pay = i.owedCents > 0 && edit;
  const emailInMore = live && c.email !== null && !emailButton;
  // D-131: three buttons at most. When the jobs and More fill the row, the PDF waits behind More too.
  const jobs = [reminder !== null, emailButton, issue, pay].filter(Boolean).length;
  const more = edit && (draft || i.status === "issued" || emailInMore);
  const pdfShown = !draft || i.lines.length > 0;
  const pdfInMore = pdfShown && edit && (remind || jobs + 1 + (more ? 1 : 0) > 3);

  const details: [string, React.ReactNode][] = [
    [
      w.billTo,
      <span key="to" className="flex flex-col">
        <Link href={`${BASE}/customers/${c.id}`} className="link link-hover font-semibold">{c.name}</Link>
        {c.contactName && <span>{w.attn(c.contactName)}</span>}
        {c.addressLine && <span>{c.addressLine}</span>}
        {cityLine && <span>{cityLine}</span>}
        <span className="text-secondary">{c.email ?? w.noEmail}</span>
      </span>,
    ],
    [
      w.for,
      <span key="memo" className="inline-flex flex-wrap items-center gap-x-2">
        <span className={i.memo ? undefined : "text-secondary"}>{i.memo ?? w.notGiven}</span>
        {draft && edit && <MemoDialog invoice={i} />}
      </span>,
    ],
  ];
  if (i.issuedOn) details.push([w.invoiceDate, w.issuedOn(f.date(i.issuedOn), i.issuedBy)]);
  if (i.dueOn) details.push([w.due, w.dueOn(f.date(i.dueOn), c.termsDays)]);

  return (
    <article aria-labelledby="invoice-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.billing.title, href: "/billing" }, { label: t.office.privatePay.title, href: BASE }, { label: name }]} />

      <RecordHeader
        titleId="invoice-title"
        title={draft ? w.draftFor(c.name) : name}
        badge={<StateLabel {...state} />}
        facts={live ? c.name : `${draft ? "" : `${c.name} · `}${dollars(i.amountCents)} · ${w.lineCount(i.lines.length)}`}
        actions={
          <>
            {reminder && <ReminderDialog invoice={i} preview={reminder} startOpen={raw.remind === "1"} />}
            {emailButton && <EmailDialog invoice={i} />}
            {issue && <IssueDialog invoice={i} />}
            {pay && <PaymentDialog invoice={i} today={i.today} />}
            {pdfShown && !pdfInMore && (
              <a href={pdf} target="_blank" rel="noopener" className="btn">
                {draft ? <FileText aria-hidden /> : <Download aria-hidden />}
                {draft ? w.previewPdf : "PDF"}
              </a>
            )}
            {edit && <InvoiceMore invoice={i} pdf={pdfInMore ? pdf : undefined} email={emailInMore} />}
          </>
        }
      />

      <Flash i={i} raw={raw} name={name} t={t} />
      <StatusAlert i={i} t={t} f={f} />
      {live && <InvoiceStats i={i} t={t} f={f} />}
      {draft && edit && i.sessions.length > 0 && (
        <Alert color="info" variant="soft">
          <AlertContent>
            <AlertTitle>{w.sessionsWaiting(i.sessions.length)}</AlertTitle>
            <AlertDescription>{w.sessionsText(c.name)}</AlertDescription>
          </AlertContent>
          <SessionsDialog invoice={i} />
        </Alert>
      )}

      <RecordColumns
        main={
          <>
            <RecordSection id="lines-title" title={w.lines} action={draft && edit && i.rates.length > 0 && i.lines.length > 0 && <LineDialog invoice={i} primary={false} />} card={false}>
              <Card className="@container">
                {i.lines.length ? (
                  <Table size="sm" stack="xl">
                    <caption className="sr-only">{w.linesCaption(name.toLowerCase(), c.name)}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.office.privatePay.date}</th>
                        <th scope="col">{w.description}</th>
                        <th scope="col" className="text-end">{w.quantity}</th>
                        <th scope="col" className="text-end">{t.office.billing.amount}</th>
                        {draft && edit && <th scope="col"><span className="sr-only">{w.remove}</span></th>}
                      </tr>
                    </thead>
                    <tbody>
                      {i.lines.map((l) => (
                        <tr key={l.id}>
                          <th scope="row" className="font-normal whitespace-nowrap">{f.dateShort(l.day)}</th>
                          <td className="@max-xl:basis-full">
                            <span className="flex flex-col gap-0.5">
                              <span>{l.description}</span>
                              <span className="text-sm text-secondary">{terms.service[l.service]} · {rateText(l.rateCents, l.unit, lang)}</span>
                            </span>
                          </td>
                          <td className="text-end whitespace-nowrap tabular-nums">{quantityText(l.quantity, l.unit, lang)}</td>
                          <td className="text-end font-semibold tabular-nums">{dollars(l.amountCents)}</td>
                          {draft && edit && (
                            <td className="text-end">
                              <RemoveLineButton invoiceId={i.id} lineId={l.id} label={w.lineFrom(f.dateShort(l.day))} />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row">{w.total}</th>
                        <td colSpan={2} />
                        <td className="text-end font-semibold tabular-nums">{dollars(i.amountCents)}</td>
                        {draft && edit && <td />}
                      </tr>
                    </tfoot>
                  </Table>
                ) : (
                  <CardBody>
                    <EmptyState
                      size="sm"
                      icon={<Receipt aria-hidden />}
                      title={w.noLines}
                      description={i.rates.length ? w.addWork : w.rateFirst}
                      actions={draft && edit && i.rates.length > 0 && <LineDialog invoice={i} primary />}
                    />
                  </CardBody>
                )}
              </Card>
            </RecordSection>
            {live && <PaymentsCard i={i} name={name} edit={edit} t={t} f={f} />}
          </>
        }
        side={
          <>
            <RecordSection id="details-title" title={w.details} card={false}>
              <Definitions rows={details} layout="stack" />
            </RecordSection>
            {!draft && (
              <RecordSection id="history-title" title={w.history}>
                <CardBody>
                  <Timeline className="[&>li]:grid-cols-[minmax(0,5rem)_auto_minmax(0,1fr)]">
                    {historyOf(i, lang).map((e) => (
                      <TimelineItem key={e.key}>
                        <TimelineStart className="pb-3 text-sm text-secondary">{f.dateShort(e.day)}</TimelineStart>
                        <TimelineMiddle />
                        <TimelineEnd className="flex flex-col gap-0.5 pb-3">
                          <span className={`font-semibold ${e.late ? "text-error" : ""}`}>{e.title}</span>
                          {e.note && <span className="text-sm text-secondary wrap-anywhere">{e.note}</span>}
                        </TimelineEnd>
                      </TimelineItem>
                    ))}
                  </Timeline>
                </CardBody>
              </RecordSection>
            )}
          </>
        }
      />
    </article>
  );
}
