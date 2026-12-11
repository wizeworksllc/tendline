// CSV text for files people open in Excel: every field quoted, rows ended with
// CRLF, and a byte-order mark so Excel reads the text as UTF-8 (accents in
// Spanish names stay right).

export type CsvValue = string | number | boolean | null | undefined;

const BOM = "﻿";
const NUMBER = /^-?\d+(\.\d+)?$/;

/**
 * One field. Text that starts with =, +, -, @, tab or carriage return would run
 * as a formula in a spreadsheet, so it gets a leading apostrophe (OWASP CSV
 * injection). Plain negative numbers are left as they are.
 */
export function csvField(value: CsvValue): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text) && !NUMBER.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** A header row and data rows as one CSV file. */
export function csv(header: string[], rows: CsvValue[][]): string {
  return BOM + [header, ...rows].map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";
}
