import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import type { PrivateInvoiceDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Download, FileText, Lock, Receipt } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { dollars } from "@/lib/format";
import { getWords } from "@/lib/lang";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { BASE, invoiceName, invoiceState, quantityText, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { getInvoice } from "../data";
import { DeleteDraftButton, EmailAgainButton, IssueDialog, LineDialog, MemoDialog, PaymentDialog, RemoveLineButton, SessionsDialog, VoidDialog } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.invoice.title };
}

/** What just happened, from the redirect after issuing or emailing. */
function Flash({ i, raw, name, t }: { i: PrivateInvoiceDetail; raw: Record<string, string | undefined>; name: string; t: StaffWords }) {
  const w = t.office.invoice;
  const lower = name.toLowerCase();
  // Once paid or void, the advice from issuing no longer fits.
  const fresh = i.status === "issued";
  const shown =
    !fresh && !raw.emailed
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
  if (i.status === "issued" && i.overdue) {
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

/** BILL-07: one private-pay invoice. A draft takes lines; an issued one is emailed, paid or voided. */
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
  const short = i.paidCents !== null ? i.amountCents - i.paidCents : 0;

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
      <span key="memo" className="flex flex-wrap items-center gap-x-2">
        <span className={i.memo ? undefined : "text-secondary"}>{i.memo ?? w.notGiven}</span>
        {draft && edit && <MemoDialog invoice={i} />}
      </span>,
    ],
  ];
  if (i.issuedOn) details.push([w.invoiceDate, w.issuedOn(f.date(i.issuedOn), i.issuedBy)]);
  if (i.dueOn) details.push([w.due, w.dueOn(f.date(i.dueOn), c.termsDays)]);
  if (!draft) details.push([w.emailedHead, i.emailedTo ? w.emailedTo(i.emailedTo, f.dateShort(i.emailedOn!)) : w.notEmailed]);
  if (i.paidCents !== null) {
    details.push([w.paid, w.paidOn(dollars(i.paidCents), f.date(i.paidOn!), short > 0 ? dollars(short) : null)]);
    if (i.paymentNote) details.push([w.paymentNote, i.paymentNote]);
  }

  return (
    <article aria-labelledby="invoice-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">{t.office.billing.title}</Link></li>
        <li><Link href={BASE}>{t.office.privatePay.title}</Link></li>
        <li><span aria-current="page">{name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="invoice-title">{draft ? w.draftFor(c.name) : `${name} · ${c.name}`}</h1>
            <StateLabel text={state.text} tone={state.tone} />
          </div>
          <p className="text-secondary">
            {dollars(i.amountCents)} · {w.lineCount(i.lines.length)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
          {draft && edit && <DeleteDraftButton invoice={i} />}
          {i.status === "issued" && edit && <VoidDialog invoice={i} />}
          {(i.status === "issued" || i.status === "paid") && edit && c.email && <EmailAgainButton invoice={i} />}
          {(!draft || i.lines.length > 0) && (
            <a href={pdf} target="_blank" rel="noopener" className="btn">
              {draft ? <FileText aria-hidden /> : <Download aria-hidden />}
              {draft ? w.previewPdf : "PDF"}
            </a>
          )}
          {draft && edit && i.lines.length > 0 && <IssueDialog invoice={i} />}
          {(i.status === "issued" || i.status === "paid") && edit && <PaymentDialog invoice={i} />}
        </div>
      </header>

      <Flash i={i} raw={raw} name={name} t={t} />
      <StatusAlert i={i} t={t} f={f} />
      {draft && edit && i.sessions.length > 0 && (
        <Alert color="info" variant="soft">
          <AlertContent>
            <AlertTitle>{w.sessionsWaiting(i.sessions.length)}</AlertTitle>
            <AlertDescription>{w.sessionsText(c.name)}</AlertDescription>
          </AlertContent>
          <SessionsDialog invoice={i} />
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="@container">
          <CardBody className="flex-row flex-wrap items-center justify-between gap-3 pb-0">
            <Heading level={2} size={5}>{w.lines}</Heading>
            {draft && edit && i.rates.length > 0 && i.lines.length > 0 && <LineDialog invoice={i} primary={false} />}
          </CardBody>
          {i.lines.length ? (
            <Table stack="xl">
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
                    <td data-label={w.description}>
                      <span className="flex flex-col gap-0.5">
                        <span>{l.description}</span>
                        <span className="text-sm text-secondary">{terms.service[l.service]} · {rateText(l.rateCents, l.unit, lang)}</span>
                      </span>
                    </td>
                    <td data-label={w.quantity} className="text-end whitespace-nowrap tabular-nums">{quantityText(l.quantity, l.unit, lang)}</td>
                    <td data-label={t.office.billing.amount} className="text-end font-semibold tabular-nums">{dollars(l.amountCents)}</td>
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
                {i.paidCents !== null && (
                  <>
                    <tr>
                      <th scope="row" className="font-normal text-secondary">{w.paidDay(f.dateShort(i.paidOn!))}</th>
                      <td colSpan={2} />
                      <td className="text-end text-secondary tabular-nums">−{dollars(i.paidCents)}</td>
                    </tr>
                    {short > 0 && (
                      <tr>
                        <th scope="row">{w.short}</th>
                        <td colSpan={2} />
                        <td className="text-end font-semibold text-warning tabular-nums">{dollars(short)}</td>
                      </tr>
                    )}
                  </>
                )}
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

        <Card>
          <CardBody>
            <MetadataList>
              {details.map(([term, value]) => (
                <MetadataItem key={term} label={term}>{value}</MetadataItem>
              ))}
            </MetadataList>
          </CardBody>
        </Card>
      </div>
    </article>
  );
}
