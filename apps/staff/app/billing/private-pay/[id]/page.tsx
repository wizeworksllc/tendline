import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import type { PrivateInvoiceDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, Download, FileText, Lock, Receipt } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { dollars, formatDay, formatShortDay } from "@/lib/format";
import { getWords } from "@/lib/lang";
import type { Lang } from "@tendline/i18n";
import { BASE, invoiceName, invoiceState, quantityText, rateText } from "@/lib/private-pay";
import { rights } from "@/lib/rights";
import { words } from "@/lib/words";
import { getInvoice } from "../data";
import { DeleteDraftButton, EmailAgainButton, IssueDialog, LineDialog, MemoDialog, PaymentDialog, RemoveLineButton, SessionsDialog, VoidDialog } from "../dialogs";

export const metadata: Metadata = { title: "Private-pay invoice" };

/** What just happened, from the redirect after issuing or emailing. */
function Flash({ i, raw, lang }: { i: PrivateInvoiceDetail; raw: Record<string, string | undefined>; lang: Lang }) {
  const name = invoiceName(i, lang);
  // Once paid or void, the advice from issuing no longer fits.
  const fresh = i.status === "issued";
  const shown =
    !fresh && !raw.emailed
      ? null
      : raw.email === "failed"
      ? { tone: "warning" as const, title: `Issued as ${name.toLowerCase()}, but the email was not sent`, text: "Try Email again, or download the PDF and send it yourself." }
      : raw.issued === "emailed"
        ? { tone: "success" as const, title: `Issued as ${name.toLowerCase()} and emailed`, text: `The PDF went to ${i.emailedTo}. Record the payment when it arrives.` }
        : raw.issued
          ? { tone: "success" as const, title: `Issued as ${name.toLowerCase()}`, text: `${i.customer.email ? "Use Email invoice, or download the PDF and send it yourself." : "Download the PDF to send it."} Record the payment when it arrives.` }
          : raw.emailed
            ? { tone: "success" as const, title: "Emailed", text: `The PDF went to ${i.emailedTo}.` }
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
function StatusAlert({ i }: { i: PrivateInvoiceDetail }) {
  if (i.status === "draft" && !i.rates.length) {
    return (
      <Alert color="warning" variant="soft">
        <AlertTriangle aria-hidden />
        <AlertContent>
          <AlertTitle>{i.customer.name} has no rates yet</AlertTitle>
          <AlertDescription>
            Lines are priced at the customer&apos;s rate.{" "}
            <Link href={`${BASE}/customers/${i.customer.id}`} className="link font-semibold">Add a rate to the customer</Link>, then come back.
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
          <AlertTitle>Overdue since {formatDay(i.dueOn!)}</AlertTitle>
          <AlertDescription>{i.customer.contactName ? `Follow up with ${i.customer.contactName}` : "Follow up with the customer"}, or record the payment if it has arrived.</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  if (i.status === "void") {
    return (
      <Alert variant="soft">
        <Lock aria-hidden />
        <AlertContent>
          <AlertTitle>Void since {formatDay(i.voidedOn!)}</AlertTitle>
          <AlertDescription>{i.voidReason}. Nothing is owed on it.</AlertDescription>
        </AlertContent>
      </Alert>
    );
  }
  return null;
}

/** BILL-07: one private-pay invoice. A draft takes lines; an issued one is emailed, paid or voided. */
export default async function PrivateInvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw, can] = await Promise.all([params, searchParams, rights()]);
  const { lang } = await getWords();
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
      "Bill to",
      <span key="to" className="flex flex-col">
        <Link href={`${BASE}/customers/${c.id}`} className="link link-hover font-semibold">{c.name}</Link>
        {c.contactName && <span>Attn: {c.contactName}</span>}
        {c.addressLine && <span>{c.addressLine}</span>}
        {cityLine && <span>{cityLine}</span>}
        <span className="text-secondary">{c.email ?? "No invoice email"}</span>
      </span>,
    ],
    [
      "For",
      <span key="memo" className="flex flex-wrap items-center gap-x-2">
        <span className={i.memo ? undefined : "text-secondary"}>{i.memo ?? "Not given"}</span>
        {draft && edit && <MemoDialog invoice={i} />}
      </span>,
    ],
  ];
  if (i.issuedOn) details.push(["Invoice date", `${formatDay(i.issuedOn)}${i.issuedBy ? ` by ${i.issuedBy}` : ""}`]);
  if (i.dueOn) details.push(["Due", `${formatDay(i.dueOn)} (${c.termsDays === 0 ? "on receipt" : `${c.termsDays} days`})`]);
  if (!draft) details.push(["Emailed", i.emailedTo ? `To ${i.emailedTo} on ${formatShortDay(i.emailedOn!)}` : "Not emailed"]);
  if (i.paidCents !== null) {
    details.push(["Paid", `${dollars(i.paidCents)} on ${formatDay(i.paidOn!)}${short > 0 ? `, ${dollars(short)} short` : ""}`]);
    if (i.paymentNote) details.push(["Payment note", i.paymentNote]);
  }

  return (
    <article aria-labelledby="invoice-title" className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/billing">Billing</Link></li>
        <li><Link href={BASE}>Private pay</Link></li>
        <li><span aria-current="page">{name}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="invoice-title">{draft ? `Draft for ${c.name}` : `${name} · ${c.name}`}</h1>
            <StateLabel text={state.text} tone={state.tone} />
          </div>
          <p className="text-secondary">
            {dollars(i.amountCents)} · {i.lines.length} {i.lines.length === 1 ? "line" : "lines"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {draft && edit && <DeleteDraftButton invoice={i} />}
          {i.status === "issued" && edit && <VoidDialog invoice={i} />}
          {(i.status === "issued" || i.status === "paid") && edit && c.email && <EmailAgainButton invoice={i} />}
          {(!draft || i.lines.length > 0) && (
            <a href={pdf} target="_blank" rel="noopener" className="btn">
              {draft ? <FileText aria-hidden /> : <Download aria-hidden />}
              {draft ? "Preview PDF" : "PDF"}
            </a>
          )}
          {draft && edit && i.lines.length > 0 && <IssueDialog invoice={i} />}
          {(i.status === "issued" || i.status === "paid") && edit && <PaymentDialog invoice={i} />}
        </div>
      </header>

      <Flash i={i} raw={raw} lang={lang} />
      <StatusAlert i={i} />
      {draft && edit && i.sessions.length > 0 && (
        <Alert color="info" variant="soft">
          <AlertContent>
            <AlertTitle>{i.sessions.length === 1 ? "1 facility session is" : `${i.sessions.length} facility sessions are`} done and not billed</AlertTitle>
            <AlertDescription>Training or consulting at {c.name}&apos;s facilities, checked out on the consultant app.</AlertDescription>
          </AlertContent>
          <SessionsDialog invoice={i} />
        </Alert>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="@container">
          <CardBody className="flex-row flex-wrap items-center justify-between gap-3 pb-0">
            <Heading level={2} size={5}>Lines</Heading>
            {draft && edit && i.rates.length > 0 && i.lines.length > 0 && <LineDialog invoice={i} primary={false} />}
          </CardBody>
          {i.lines.length ? (
            <Table stack="xl">
              <caption className="sr-only">Lines of {name.toLowerCase()} for {c.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col" className="text-end">Quantity</th>
                  <th scope="col" className="text-end">Amount</th>
                  {draft && edit && <th scope="col"><span className="sr-only">Remove</span></th>}
                </tr>
              </thead>
              <tbody>
                {i.lines.map((l) => (
                  <tr key={l.id}>
                    <th scope="row" className="font-normal whitespace-nowrap">{formatShortDay(l.day)}</th>
                    <td data-label="Description">
                      <span className="flex flex-col gap-0.5">
                        <span>{l.description}</span>
                        <span className="text-sm text-secondary">{words.service[l.service]} · {rateText(l.rateCents, l.unit, lang)}</span>
                      </span>
                    </td>
                    <td data-label="Quantity" className="text-end whitespace-nowrap tabular-nums">{quantityText(l.quantity, l.unit, lang)}</td>
                    <td data-label="Amount" className="text-end font-semibold tabular-nums">{dollars(l.amountCents)}</td>
                    {draft && edit && (
                      <td className="text-end">
                        <RemoveLineButton invoiceId={i.id} lineId={l.id} label={`the line from ${formatShortDay(l.day)}`} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td colSpan={2} />
                  <td className="text-end font-semibold tabular-nums">{dollars(i.amountCents)}</td>
                  {draft && edit && <td />}
                </tr>
                {i.paidCents !== null && (
                  <>
                    <tr>
                      <th scope="row" className="font-normal text-secondary">Paid {formatShortDay(i.paidOn!)}</th>
                      <td colSpan={2} />
                      <td className="text-end text-secondary tabular-nums">−{dollars(i.paidCents)}</td>
                    </tr>
                    {short > 0 && (
                      <tr>
                        <th scope="row">Short</th>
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
                title="No lines yet"
                description={i.rates.length ? "Add each piece of work: its date, what was done and how many hours or sessions." : "Add a rate to the customer first."}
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
