// AUTH-06, D-54: a renewal request to the Regional Center as a PDF, US Letter.
// Built from the stored request each time it is asked for. It names the client
// and the UCI because the Regional Center needs them, so Tendline never emails
// it: staff download it and send it the way the Regional Center takes client
// details. Written in English, the language the Regional Center works in.
import { PDFDocument, StandardFonts } from "pdf-lib";
import { MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";
import type { UnitsPeriod } from "@tendline/contracts";

export interface RenewalRequestPdfInput {
  agency: { name: string; phone: string | null };
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  /** The day on the letter: the day it was sent, or today for a draft. YYYY-MM-DD. */
  date: string;
  regionalCenter: string;
  coordinator: { name: string | null; email: string | null; phone: string | null };
  client: { name: string; uci: string | null };
  authorization: {
    number: string;
    service: string;
    /** "4417-92" or "A1234-PO5": the service code with its sub-code. */
    serviceCode: string;
    /** Null for a community partner's service (D-179). */
    vendorNumber: string | null;
    startDate: string;
    endDate: string;
    unitsAuthorized: number;
    unitsUsed: number;
    /** D-177: units authorized and asked for are for each month, or for all the dates. */
    unitsPeriod: UnitsPeriod;
  };
  /** What one unit is: "15 min", "Hour". */
  unit: string;
  ask: { units: number; startDate: string; endDate: string; reason: string };
  requestedBy: string | null;
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 60;
const WIDTH = PAGE.width - 2 * MARGIN;
const LABEL_WIDTH = 150;
const longDay = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const day = (iso: string, long = false) => (long ? longDay : shortDay).format(new Date(`${iso}T00:00:00Z`));
const units = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);

/** The request as PDF bytes. */
export async function renewalRequestPdf(r: RenewalRequestPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const title = `Renewal request, authorization ${r.authorization.number}`;
  doc.setTitle(`${title} · ${r.agency.name}`);
  doc.setAuthor(r.agency.name);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;
  const room = (needed: number) => {
    if (y - needed >= MARGIN + 20) return;
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  };
  const paragraph = (s: string, size = 10.5, font = f.regular) => {
    for (const line of wrap(font, size, s, WIDTH)) {
      room(size + 4);
      text(page, line, MARGIN, y, font, size);
      y -= size + 4;
    }
  };

  // The agency's logo or name, and the day.
  const art = await embedArt(doc, r.art);
  if (art) drawArt(page, art, r.agency.name, f, { x: MARGIN, top: y + 8 });
  else text(page, r.agency.name, MARGIN, y - 4, f.bold, 15);
  if (r.agency.phone) text(page, r.agency.phone, MARGIN, art ? y - 36 : y - 22, f.regular, 9.5, MUTED);
  right(page, day(r.date, true), PAGE.width - MARGIN, y - 4, f.regular, 10.5);
  y -= 64;

  // Who it is for.
  const to = [r.coordinator.name ? `${r.coordinator.name}, Service Coordinator` : "Service Coordinator", r.regionalCenter, r.coordinator.email, r.coordinator.phone];
  for (const [i, line] of to.filter((l): l is string => Boolean(l)).entries()) {
    text(page, line, MARGIN, y, i === 0 ? f.bold : f.regular, 10.5);
    y -= 15;
  }
  y -= 16;

  text(page, title, MARGIN, y, f.bold, 16, accentOf(r.art));
  y -= 28;
  paragraph(
    `We ask ${r.regionalCenter} to renew authorization ${r.authorization.number} for ${r.client.name}${r.client.uci ? `, UCI ${r.client.uci}` : ""}, for the period and units below.`,
  );
  y -= 12;

  // The facts, one label and value a row.
  const monthly = r.authorization.unitsPeriod === "month";
  const rows: [string, string][] = [
    ["Client", r.client.name],
    ["UCI", r.client.uci ?? "Not on file"],
    ["Service", r.authorization.service],
    ["Service code", r.authorization.serviceCode],
    ["Vendor number", r.authorization.vendorNumber ?? "None"],
    ["Unit", r.unit],
    ["Current authorization", `${day(r.authorization.startDate)} to ${day(r.authorization.endDate)}`],
    [monthly ? "Units authorized a month" : "Units authorized", units(r.authorization.unitsAuthorized)],
    ["Units used so far", units(r.authorization.unitsUsed)],
    ["Period asked for", `${day(r.ask.startDate)} to ${day(r.ask.endDate)}`],
    [monthly ? "Units asked for a month" : "Units asked for", units(r.ask.units)],
  ];
  for (const [label, value] of rows) {
    const lines = wrap(f.regular, 10.5, value, WIDTH - LABEL_WIDTH);
    room(lines.length * 14 + 8);
    text(page, label, MARGIN, y, f.bold, 10, MUTED);
    lines.forEach((l, i) => text(page, l, MARGIN + LABEL_WIDTH, y - i * 14, f.regular, 10.5));
    y -= (lines.length - 1) * 14 + 8;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.5, color: RULE });
    y -= 14;
  }

  y -= 10;
  room(40);
  text(page, "Why the client still needs this service", MARGIN, y, f.bold, 11);
  y -= 18;
  for (const part of r.ask.reason.split(/\n+/).filter((p) => p.trim())) {
    paragraph(part);
    y -= 6;
  }

  y -= 14;
  room(60);
  paragraph(`Please send the renewed authorization, or any questions, to ${r.agency.name}${r.agency.phone ? ` at ${r.agency.phone}` : ""}.`);
  y -= 18;
  if (r.requestedBy) paragraph(r.requestedBy, 10.5, f.bold);
  paragraph(r.agency.name);

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    if (pages.length > 1) right(p, `Page ${i + 1} of ${pages.length}`, PAGE.width - MARGIN, MARGIN - 30, f.regular, 8.5, MUTED);
    text(p, `${title} · ${r.agency.name}`, MARGIN, MARGIN - 30, f.regular, 8.5, MUTED);
  });
  return doc.save();
}
