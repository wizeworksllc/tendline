// A small Excel (.xlsx) writer: one sheet of text and numbers, a bold header
// row, column widths, money cells shown as dollars, and frozen header rows.
// An .xlsx file is a ZIP of XML parts; the parts are stored, not compressed,
// which every spreadsheet program reads. No outside library, so nothing
// third-party touches the client data in a billing file.

import { zip } from "./zip.ts";

/** A cell: text, a number, money in cents (shown as dollars), or empty. */
export type XlsxCell = string | number | { cents: number } | null;

export interface XlsxSheet {
  name: string;
  /** Rows above the table, such as a title. They are not frozen. */
  title?: string[];
  header: string[];
  rows: XlsxCell[][];
  /** A last row in bold, such as totals. */
  footer?: XlsxCell[];
  /** Column widths in characters; missing ones are worked out from the text. */
  widths?: number[];
}

/** XML 1.0 refuses control characters other than tab, line feed and carriage return. */
const allowedInXml = (ch: string) => {
  const c = ch.charCodeAt(0);
  return c >= 0x20 || c === 0x09 || c === 0x0a || c === 0x0d;
};

const xml = (text: string) =>
  Array.from(text)
    .filter(allowedInXml)
    .join("")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** "A", "B", ... "Z", "AA": the column letters for a 0-based index. */
export function columnName(i: number): string {
  let n = i + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

// Styles: 0 plain, 1 bold, 2 money, 3 bold money, 4 large bold title.
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs>
</styleSheet>`;

function cellXml(ref: string, cell: XlsxCell, bold: boolean): string {
  if (cell === null || cell === "") return "";
  if (typeof cell === "number") return `<c r="${ref}"${bold ? ' s="1"' : ""}><v>${Number.isFinite(cell) ? cell : 0}</v></c>`;
  if (typeof cell === "object") return `<c r="${ref}" s="${bold ? 3 : 2}"><v>${cell.cents / 100}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${bold ? ' s="1"' : ""}><is><t xml:space="preserve">${xml(cell)}</t></is></c>`;
}

const textOf = (c: XlsxCell) => (c === null ? "" : typeof c === "object" ? (c.cents / 100).toFixed(2) : String(c));

function sheetXml(s: XlsxSheet): string {
  const title = s.title ?? [];
  const top = title.length ? title.length + 1 : 0;
  const all: XlsxCell[][] = [s.header, ...s.rows, ...(s.footer ? [s.footer] : [])];
  const widths = s.header.map((_, i) => s.widths?.[i] ?? Math.min(50, Math.max(6, ...all.map((r) => textOf(r[i] ?? null).length + 2))));
  const rows: string[] = [];
  title.forEach((t, i) => rows.push(`<row r="${i + 1}"><c r="A${i + 1}" t="inlineStr" s="${i === 0 ? 4 : 0}"><is><t xml:space="preserve">${xml(t)}</t></is></c></row>`));
  all.forEach((r, i) => {
    const n = top + i + 1;
    const bold = i === 0 || (s.footer !== undefined && i === all.length - 1);
    rows.push(`<row r="${n}">${r.map((c, j) => cellXml(`${columnName(j)}${n}`, c, bold)).join("")}</row>`);
  });
  const headerRow = top + 1;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>
<sheetData>${rows.join("")}</sheetData>
</worksheet>`;
}

function workbook(name: string): Record<string, string> {
  return {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${xml(name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    "xl/styles.xml": STYLES,
  };
}

/** One sheet as the bytes of an .xlsx file. */
export function xlsx(sheet: XlsxSheet): Uint8Array {
  return zip({ ...workbook(sheet.name), "xl/worksheets/sheet1.xml": sheetXml(sheet) });
}

