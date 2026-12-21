// PLAT-06: everything the agency holds, in open formats, whenever the Owner asks.
// One ZIP: a CSV file per table and every stored file (documents, referral files,
// receipts, lesson videos), with a README that says what is in it.
//
// The tables are read from the database's own catalog, so a new table is in the
// export the day it is made. Row-level security still applies: the export reads as
// the agency, so it can only ever hold the agency's own rows.
//
// The ZIP is sent as it is made, one table or file at a time, so a large agency
// never fills the server's memory. Each table is read in its own short
// transaction: no transaction stays open while a slow connection downloads.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { auditEvents, withTenant, type Db } from "@tendline/db";
import { DATA_EXPORT_HISTORY, type DataExportRecord } from "@tendline/contracts";
import { csv, zipStream, type CsvValue, type ZipEntry } from "@tendline/documents";
import type { StorageAdapter } from "@tendline/adapter-storage";
import { audit } from "./audit.ts";
import { type Env, zoneOf } from "./http.ts";
import { local, split } from "./time.ts";

/**
 * Columns never exported. A visit code's token is what its QR code holds: with a copy,
 * anyone could check in a visit at that client's home without the binder.
 */
const LEFT_OUT = new Set(["token"]); // slop-ok: column names, not a value list

/** A column that holds a storage key: the file goes in the ZIP, and the CSV names where. */
const FILE_COLUMN = /_key$/;

const EXTENSION: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/heic": ".heic",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "audio/mpeg": ".mp3",
  "text/vtt": ".vtt",
};

interface Table {
  name: string;
  columns: string[];
}

type Row = Record<string, unknown>;

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** A value as CSV text. Postgres writes times as ISO 8601 in to_jsonb; lists and objects become JSON. */
function cell(v: unknown): CsvValue {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") return JSON.stringify(v);
  return v as CsvValue;
}

/** "visit_expenses", "receipt_key" → the file's place in the ZIP, with an extension when the row says its type. */
function filePath(table: string, column: string, row: Row): string {
  const name = typeof row.file_name === "string" ? row.file_name : "";
  const type = row[column.replace(FILE_COLUMN, "_type")] ?? row.content_type;
  const fromName = /\.[A-Za-z0-9]{1,5}$/.exec(name)?.[0]?.toLowerCase();
  const ext = fromName ?? (typeof type === "string" ? (EXTENSION[type] ?? "") : "");
  const owner = column === "blob_key" || column === "file_key" ? "" : `-${column.replace(FILE_COLUMN, "")}`;
  return `files/${table}/${String(row.id)}${owner}${ext}`;
}

function readme(made: string, tables: Table[]): string {
  return [
    "All agency data",
    `Made ${made} (UTC).`,
    "",
    "This file holds client health information. Keep it on an encrypted drive. Do not email it or put it in a shared folder.",
    "",
    "tables/  One CSV file a table, with a header row. Times are ISO 8601 with their UTC offset. Lists and notes are JSON.",
    "files/   Every stored file: client documents, referral files, receipts and lesson videos.",
    "         Where a table row has a file, its *_file column names the file's place in this folder.",
    "         A file storage could not find is listed in missing-files.txt, at the end.",
    "",
    "Not in this file:",
    "- Visit codes (cards.token). With a copy, anyone could check in a visit without the binder. Print new codes from Tendline instead.",
    "- Passwords and two-step sign-in secrets. They never leave the sign-in service.",
    "- Branding and web addresses. Tendline support sets these; ask them for a copy.",
    "",
    `Tables (${tables.length}): ${tables.map((t) => t.name).join(", ")}`,
    "",
  ].join("\r\n");
}

export function dataExportRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<Env>();
  const scope = (c: Context<Env>) => ({ tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) });

  // GET /settings/data-export/history: who downloaded everything, and when. Read from the audit log.
  r.get("/data-export/history", async (c) => {
    const rows = await withTenant(db, scope(c), (tx) =>
      tx.execute<{ at: string; by: string | null }>(sql`
        select ${local(sql`a.at`)} as at, s.name as by
        from ${auditEvents} a left join app.staff s on s.id = a.actor_id
        where a.action = 'export' and a.entity = 'tenant_data'
        order by a.at desc
        limit ${DATA_EXPORT_HISTORY}`),
    );
    return c.json(rows.map((r) => ({ at: split(r.at)!, by: r.by })) satisfies DataExportRecord[]);
  });

  // GET /settings/data-export: the whole ZIP. Audited before the first byte is sent.
  r.get("/data-export", async (c) => {
    const s = scope(c);
    const tables = await withTenant(db, s, async (tx) => {
      const rows = await tx.execute<{ name: string; columns: string[] }>(sql`
        select c.table_name::text as name, array_agg(c.column_name::text order by c.ordinal_position) as columns
        from information_schema.columns c
        join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
        where c.table_schema = 'app' and t.table_type = 'BASE TABLE'
          and exists (select 1 from information_schema.columns k
                      where k.table_schema = 'app' and k.table_name = c.table_name and k.column_name = 'tenant_id')
        group by c.table_name
        order by c.table_name`);
      await tx.insert(auditEvents).values(audit(c, "export", "tenant_data", null, null, { tables: rows.length }));
      return rows.map((t) => ({ name: t.name, columns: t.columns }));
    });
    const made = new Date().toISOString();

    async function* parts(): AsyncGenerator<ZipEntry> {
      const missing: string[] = [];
      yield { name: "README.txt", content: readme(made.slice(0, 16).replace("T", " "), tables) };
      for (const t of tables) {
        const columns = t.columns.filter((col) => !LEFT_OUT.has(col));
        const order = t.columns.includes("id") ? " order by id" : "";
        const rows = await withTenant(db, s, (tx) =>
          tx.execute<{ r: Row }>(sql.raw(`select to_jsonb(x) as r from app.${quote(t.name)} x${order}`)),
        );
        const files: { key: string; path: string }[] = [];
        const header = columns.map((col) => col.replace(FILE_COLUMN, "_file"));
        const body = rows.map(({ r }) =>
          columns.map((col) => {
            const v = r[col];
            if (!FILE_COLUMN.test(col) || typeof v !== "string" || !v) return cell(v);
            const path = filePath(t.name, col, r);
            files.push({ key: v, path });
            return path;
          }),
        );
        yield { name: `tables/${t.name}.csv`, content: csv(header, body) };
        for (const f of files) {
          const file = await storage.get(f.key);
          if (file) yield { name: f.path, content: file.bytes };
          else missing.push(f.path);
        }
      }
      if (missing.length) yield { name: "missing-files.txt", content: missing.join("\r\n") + "\r\n" };
    }

    return new Response(zipStream(parts()), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="agency-data-${made.slice(0, 10)}.zip"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  return r;
}
