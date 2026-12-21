// BILL-07: a private-pay invoice as a PDF, US Letter. Built from the stored
// invoice each time it is asked for, so the file always matches the record.
// It names the customer and the work, never a client.
import { PDFDocument, StandardFonts, type PDFPage } from "pdf-lib";
import { INK, MUTED, RULE, printable, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

export interface InvoicePdfLine {
  day: string;
  description: string;
  /** "2.5 hours", "1 session". */
  quantity: string;
  /** "$150.00 / hour". */
  rate: string;
  amountCents: number;
}

export interface InvoicePdfInput {
  agency: { name: string; phone: string | null; email: string | null };
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  /** Null for a draft, which prints as a draft with no number. */
  number: number | null;
  issuedOn: string | null;
  dueOn: string | null;
  memo: string | null;
  billTo: { name: string; contactName: string | null; addressLine: string | null; cityLine: string | null; email: string | null };
  lines: InvoicePdfLine[];
  totalCents: number;
  /** Every payment, oldest first (D-109). */
  payments: { amountCents: number; paidOn: string }[];
  void: boolean;
  termsDays: number;
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 54;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => money.format(cents / 100);
const longDay = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const day = (iso: string, long = true) => (long ? longDay : shortDay).format(new Date(`${iso}T00:00:00Z`));

/** Columns of the lines table: date, description, quantity, rate, amount. */
const COLS = { date: MARGIN, description: MARGIN + 82, quantityRight: 400, rateRight: 486, amountRight: PAGE.width - MARGIN } as const;
const DESCRIPTION_WIDTH = 300 - 82 - 18;

function tableHead(page: PDFPage, f: Fonts, y: number): number {
  const size = 9;
  text(page, "Date", COLS.date, y, f.bold, size, MUTED);
  text(page, "Description", COLS.description, y, f.bold, size, MUTED);
  right(page, "Quantity", COLS.quantityRight, y, f.bold, size, MUTED);
  right(page, "Rate", COLS.rateRight, y, f.bold, size, MUTED);
  right(page, "Amount", COLS.amountRight, y, f.bold, size, MUTED);
  page.drawLine({ start: { x: MARGIN, y: y - 6 }, end: { x: PAGE.width - MARGIN, y: y - 6 }, thickness: 0.75, color: RULE });
  return y - 22;
}

/** The invoice as PDF bytes. */
export async function invoicePdf(inv: InvoicePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const title = inv.number === null ? "Draft invoice" : `Invoice ${inv.number}`;
  doc.setTitle(`${title} · ${inv.agency.name}`);
  doc.setAuthor(inv.agency.name);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };

  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;

  // The agency's logo or name, then what this is, its number and dates on the right.
  const art = await embedArt(doc, inv.art);
  if (art) drawArt(page, art, inv.agency.name, f, { x: MARGIN, top: y + 8 });
  else text(page, inv.agency.name, MARGIN, y - 4, f.bold, 15);
  const contact = [inv.agency.phone, inv.agency.email].filter(Boolean).join("  ·  ");
  if (contact) text(page, contact, MARGIN, art ? y - 36 : y - 22, f.regular, 9.5, MUTED);
  const heading = inv.void ? "Void invoice" : title;
  right(page, heading, PAGE.width - MARGIN, y - 6, f.bold, 20, inv.void ? MUTED : accentOf(inv.art));
  let ry = y - 28;
  const facts: [string, string][] = [];
  if (inv.issuedOn) facts.push(["Date", day(inv.issuedOn)]);
  if (inv.dueOn) facts.push(["Due", day(inv.dueOn)]);
  if (inv.number === null) facts.push(["Status", "Not issued yet"]);
  for (const [label, value] of facts) {
    right(page, value, PAGE.width - MARGIN, ry, f.regular, 10);
    right(page, label, PAGE.width - MARGIN - f.regular.widthOfTextAtSize(printable(f.regular, value), 10) - 8, ry, f.bold, 10, MUTED);
    ry -= 15;
  }
  y = Math.min(y - 60, ry - 10);

  // Bill to.
  text(page, "Bill to", MARGIN, y, f.bold, 9, MUTED);
  y -= 15;
  for (const [i, line] of [inv.billTo.name, inv.billTo.contactName ? `Attn: ${inv.billTo.contactName}` : null, inv.billTo.addressLine, inv.billTo.cityLine, inv.billTo.email]
    .filter((l): l is string => Boolean(l))
    .entries()) {
    text(page, line, MARGIN, y, i === 0 ? f.bold : f.regular, 10.5);
    y -= 14;
  }
  if (inv.memo) {
    y -= 8;
    text(page, "For", MARGIN, y, f.bold, 9, MUTED);
    y -= 15;
    for (const l of wrap(f.regular, 10.5, inv.memo, PAGE.width - 2 * MARGIN)) {
      text(page, l, MARGIN, y, f.regular, 10.5);
      y -= 14;
    }
  }
  y -= 18;
  y = tableHead(page, f, y);

  const size = 10;
  const lead = 13;
  for (const l of inv.lines) {
    const desc = wrap(f.regular, size, l.description, DESCRIPTION_WIDTH);
    // The rule sits halfway between this row's last line and the next row's first.
    const height = (desc.length - 1) * lead + 18;
    if (y - height < MARGIN + 90) {
      page = doc.addPage([PAGE.width, PAGE.height]);
      y = tableHead(page, f, PAGE.height - MARGIN);
    }
    text(page, day(l.day, false), COLS.date, y, f.regular, size);
    desc.forEach((d, i) => text(page, d, COLS.description, y - i * lead, f.regular, size));
    right(page, l.quantity, COLS.quantityRight, y, f.regular, size);
    right(page, l.rate, COLS.rateRight, y, f.regular, size);
    right(page, dollars(l.amountCents), COLS.amountRight, y, f.regular, size);
    const rule = y - (desc.length - 1) * lead - 6;
    page.drawLine({ start: { x: MARGIN, y: rule }, end: { x: PAGE.width - MARGIN, y: rule }, thickness: 0.5, color: RULE });
    y -= height;
  }

  // Totals.
  if (y < MARGIN + 110 + 16 * inv.payments.length) {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  }
  y -= 6;
  const totals: [string, string, boolean][] = [["Total", dollars(inv.totalCents), inv.payments.length === 0]];
  if (inv.payments.length) {
    for (const p of inv.payments) totals.push([`Paid ${day(p.paidOn, false)}`, `-${dollars(p.amountCents)}`, false]);
    const paid = inv.payments.reduce((s, p) => s + p.amountCents, 0);
    totals.push(["Balance due", dollars(Math.max(0, inv.totalCents - paid)), true]);
  }
  for (const [label, value, strong] of totals) {
    right(page, value, COLS.amountRight, y, strong ? f.bold : f.regular, strong ? 12 : 10.5);
    right(page, label, COLS.rateRight, y, strong ? f.bold : f.regular, strong ? 12 : 10.5, strong ? INK : MUTED);
    y -= strong ? 20 : 16;
  }

  // Terms, then page numbers on every page.
  const terms = inv.void
    ? "This invoice is void. Nothing is owed on it."
    : inv.termsDays === 0
      ? "Payment is due on receipt."
      : `Payment is due within ${inv.termsDays} days of the invoice date.`;
  y -= 10;
  const notes = [inv.void ? terms : `${terms} Please quote the invoice number with your payment.`];
  // On its own line, so the phone number never breaks in two.
  if (inv.agency.phone) notes.push(`Questions: ${inv.agency.phone}`);
  for (const note of notes) {
    for (const l of wrap(f.regular, 9.5, note, PAGE.width - 2 * MARGIN)) {
      text(page, l, MARGIN, y, f.regular, 9.5, MUTED);
      y -= 13;
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    if (pages.length > 1) right(p, `Page ${i + 1} of ${pages.length}`, PAGE.width - MARGIN, MARGIN - 24, f.regular, 8.5, MUTED);
    text(p, `${title} · ${inv.agency.name}`, MARGIN, MARGIN - 24, f.regular, 8.5, MUTED);
  });

  return doc.save();
}
