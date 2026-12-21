// Object storage for files on a client's record (CLIENT-07, PLAT-10). Every
// file lives under tenants/<tenant_id>/ (architecture.md). The platform never
// hands the browser a link to a file: the API reads it and sends it on after
// the same tenant and role checks as every other record, and audits the open.
//
// Two adapters, each signing its own requests, so no vendor SDK is needed:
//   s3Storage         the S3 API: MinIO locally, S3 in AWS (Signature Version 4)
//   azureBlobStorage  Azure Blob Storage: Tendline's storage account
//                     (hosting.md), and Azurite locally (Shared Key)
import { createHash, createHmac } from "node:crypto";
import { createReadStream, openAsBlob } from "node:fs";
import { readFile } from "node:fs/promises";

export interface StoredFile {
  bytes: Uint8Array;
  contentType: string;
}

export interface StorageAdapter {
  /** Stores the bytes at the key, replacing anything there. */
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** The file at the key, or null when there is none. */
  get(key: string): Promise<StoredFile | null>;
  /** The bytes from start to end (both included), or the whole file, as they arrive: for files too large to hold in memory. */
  open(key: string, range?: ByteRange): Promise<ReadableStream<Uint8Array> | null>;
  /** Stores a file from this computer's disk without holding it in memory. */
  putFile(key: string, path: string, contentType: string): Promise<void>;
  /** Deletes the file. One that is not there is already deleted. */
  remove(key: string): Promise<void>;
}

export interface ByteRange {
  start: number;
  end: number;
}

/** The key for a file on a client's record. IDs only: never a name or a file name a person typed. */
export const documentKey = (tenantId: string, clientId: string, documentId: string) => `tenants/${tenantId}/clients/${clientId}/documents/${documentId}`;
/** STAFF-05: a file on a staff record. IDs only, as a client document. */
export const staffDocumentKey = (tenantId: string, staffId: string, documentId: string) => `tenants/${tenantId}/staff/${staffId}/documents/${documentId}`;

/** The key for a receipt photo on a visit's expense (EXP-03). IDs only. */
export const receiptKey = (tenantId: string, visitId: string, expenseId: string) => `tenants/${tenantId}/visits/${visitId}/receipts/${expenseId}`;

/** The key for a file sent with a referral (REF-01). IDs only. */
export const referralFileKey = (tenantId: string, referralId: string, fileId: string) => `tenants/${tenantId}/referrals/${referralId}/files/${fileId}`;

/** The key for an image on the agency's public website (WEB-08). IDs only. */
export const siteImageKey = (tenantId: string, imageId: string) => `tenants/${tenantId}/site/${imageId}`;

/** The key for a staff member's, client's or facility's photo (PLAT-12). The photo's own ID only: never whose it is. */
export const photoKey = (tenantId: string, photoId: string) => `tenants/${tenantId}/photos/${photoId}`;

/** The key for a picture or file in a news or library item (CONTENT-05). IDs only. */
export const contentMediaKey = (tenantId: string, itemId: string, mediaId: string) => `tenants/${tenantId}/content/${itemId}/media/${mediaId}`;

/** The key for a file of a training course (LMS-06): an agency's own, or Tendline's (tenantId null), which agencies share (LMS-10). */
export const courseFileKey = (tenantId: string | null, courseId: string, fileId: string) => `${tenantId ? `tenants/${tenantId}` : "platform"}/courses/${courseId}/files/${fileId}`;
/** One part of an upload, numbered from 1. The parts are joined, then deleted. */
export const partKey = (fileKey: string, n: number) => `${fileKey}.parts/${n}`;

/** In memory, for tests. */
export function memoryStorage(): StorageAdapter & { keys(): string[] } {
  const files = new Map<string, StoredFile>();
  return {
    async put(key, bytes, contentType) {
      files.set(key, { bytes: new Uint8Array(bytes), contentType });
    },
    async get(key) {
      return files.get(key) ?? null;
    },
    async open(key, range) {
      const f = files.get(key);
      if (!f) return null;
      return new Response((range ? f.bytes.slice(range.start, range.end + 1) : f.bytes) as Uint8Array<ArrayBuffer>).body;
    },
    async putFile(key, path, contentType) {
      files.set(key, { bytes: new Uint8Array(await readFile(path)), contentType });
    },
    async remove(key) {
      files.delete(key);
    },
    keys: () => [...files.keys()],
  };
}

/** The one call the adapter makes; tests pass their own. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface S3Options {
  /** http://localhost:9000 for MinIO, https://s3.<region>.amazonaws.com for AWS. */
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  region?: string;
  fetch?: Fetch;
  /** The time the request is signed at; tests fix it. */
  now?: () => Date;
}

const sha256Hex = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
async function fileSha256(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}
const rangeHeader = (r?: ByteRange): Record<string, string> => (r ? { range: `bytes=${r.start}-${r.end}` } : {});
/** The body of a file being read, or null when there is no such file. */
function streamOf(res: Response, key: string): ReadableStream<Uint8Array> | null {
  if (res.status === 404) return null;
  if (!res.ok || !res.body) throw new Error(`Storage could not read ${key} (${res.status})`);
  return res.body;
}
async function removed(res: Response, key: string): Promise<void> {
  if (!res.ok && res.status !== 404) throw new Error(`Storage could not delete ${key} (${res.status})`);
}
const hmac = (key: string | Buffer, data: string) => createHmac("sha256", key).update(data).digest();
/** Each path segment encoded as SigV4 asks: everything but unreserved characters. */
const encodePath = (path: string) =>
  path
    .split("/")
    .map((s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join("/");

/**
 * Signs one request with AWS Signature Version 4 and returns the headers to
 * send. Path-style addressing (/<bucket>/<key>), which MinIO and S3 both take.
 */
export function signS3(
  o: Pick<S3Options, "accessKey" | "secretKey" | "region">,
  req: { method: string; url: URL; payloadHash: string; headers?: Record<string, string>; at: Date },
): Record<string, string> {
  const region = o.region ?? "us-east-1";
  const amzDate = req.at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const headers: Record<string, string> = {
    ...Object.fromEntries(Object.entries(req.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v.trim()])),
    host: req.url.host,
    "x-amz-content-sha256": req.payloadHash,
    "x-amz-date": amzDate,
  };
  const names = Object.keys(headers).sort();
  const canonical = [
    req.method,
    encodePath(decodeURIComponent(req.url.pathname)),
    "",
    ...names.map((n) => `${n}:${headers[n]}`),
    "",
    names.join(";"),
    req.payloadHash,
  ].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonical)].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${o.secretKey}`, day), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", key).update(toSign).digest("hex");
  // fetch sets Host itself from the URL; it was signed above, and is not sent twice.
  const rest = Object.fromEntries(Object.entries(headers).filter(([k]) => k !== "host"));
  return { ...rest, authorization: `AWS4-HMAC-SHA256 Credential=${o.accessKey}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}` };
}

export function s3Storage(o: S3Options): StorageAdapter {
  const send: Fetch = o.fetch ?? fetch;
  const now = o.now ?? (() => new Date());
  const url = (key: string) => new URL(`${o.endpoint.replace(/\/$/, "")}/${encodePath(o.bucket)}/${encodePath(key)}`);
  const request = (method: string, target: URL, body?: Uint8Array, headers: Record<string, string> = {}) =>
    send(target.toString(), {
      method,
      headers: signS3(o, { method, url: target, payloadHash: sha256Hex(body ?? ""), headers, at: now() }),
      ...(body ? { body: Buffer.from(body) } : {}),
    });
  let bucketReady = false;

  return {
    async open(key, range) {
      return streamOf(await request("GET", url(key), undefined, rangeHeader(range)), key);
    },
    async putFile(key, path, contentType) {
      const target = url(key);
      const headers = signS3(o, { method: "PUT", url: target, payloadHash: await fileSha256(path), headers: { "content-type": contentType }, at: now() });
      const res = await send(target.toString(), { method: "PUT", headers, body: await openAsBlob(path) });
      if (!res.ok) throw new Error(`Storage refused the file at ${key} (${res.status})`);
    },
    async remove(key) {
      await removed(await request("DELETE", url(key)), key);
    },
    async put(key, bytes, contentType) {
      let res = await request("PUT", url(key), bytes, { "content-type": contentType });
      // A new local MinIO has no bucket yet: make it once, then store the file.
      if (res.status === 404 && !bucketReady) {
        const made = await request("PUT", new URL(`${o.endpoint.replace(/\/$/, "")}/${encodePath(o.bucket)}`));
        if (!made.ok && made.status !== 409) throw new Error(`Storage refused to make the bucket (${made.status})`);
        bucketReady = true;
        res = await request("PUT", url(key), bytes, { "content-type": contentType });
      }
      // The key holds IDs only, so it is safe in an error message.
      if (!res.ok) throw new Error(`Storage refused the file at ${key} (${res.status})`);
      bucketReady = true;
    },
    async get(key) {
      const res = await request("GET", url(key));
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Storage could not read ${key} (${res.status})`);
      return { bytes: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get("content-type") ?? "application/octet-stream" };
    },
  };
}

export interface AzureBlobOptions {
  account: string;
  /** The account key, base64, from the vault (AZURE-STORAGE-KEY). */
  key: string;
  container: string;
  /** Default https://<account>.blob.core.windows.net. Azurite: http://127.0.0.1:10000/devstoreaccount1. */
  endpoint?: string;
  fetch?: Fetch;
  /** The time the request is signed at; tests fix it. */
  now?: () => Date;
}

const BLOB_VERSION = "2025-01-05";

/**
 * Signs one request with the account key (Shared Key) and returns the
 * headers to send. `headers` carries every header that is sent.
 */
export function signAzureBlob(
  o: Pick<AzureBlobOptions, "account" | "key">,
  req: { method: string; url: URL; headers: Record<string, string>; contentLength: number },
): string {
  const h = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), v.trim()]));
  const msHeaders = Object.keys(h)
    .filter((k) => k.startsWith("x-ms-"))
    .sort()
    .map((k) => `${k}:${h[k]}\n`)
    .join("");
  const params = [...req.url.searchParams.keys()].map((k) => k.toLowerCase());
  const query = [...new Set(params)]
    .sort()
    .map((k) => `\n${k}:${req.url.searchParams.getAll(k).sort().join(",")}`)
    .join("");
  const toSign = [
    req.method,
    h["content-encoding"] ?? "",
    h["content-language"] ?? "",
    req.contentLength ? String(req.contentLength) : "",
    h["content-md5"] ?? "",
    h["content-type"] ?? "",
    "", // Date: x-ms-date is sent instead
    h["if-modified-since"] ?? "",
    h["if-match"] ?? "",
    h["if-none-match"] ?? "",
    h["if-unmodified-since"] ?? "",
    h.range ?? "",
    msHeaders + `/${o.account}${req.url.pathname}${query}`,
  ].join("\n");
  const signature = createHmac("sha256", Buffer.from(o.key, "base64")).update(toSign, "utf8").digest("base64");
  return `SharedKey ${o.account}:${signature}`;
}

export function azureBlobStorage(o: AzureBlobOptions): StorageAdapter {
  const send: Fetch = o.fetch ?? fetch;
  const now = o.now ?? (() => new Date());
  const base = (o.endpoint ?? `https://${o.account}.blob.core.windows.net`).replace(/\/$/, "");
  const blobUrl = (key: string) => new URL(`${base}/${encodePath(o.container)}/${encodePath(key)}`);
  const request = (method: string, target: URL, body?: Uint8Array, extra: Record<string, string> = {}) => {
    const headers = { "x-ms-date": now().toUTCString(), "x-ms-version": BLOB_VERSION, ...extra };
    const authorization = signAzureBlob(o, { method, url: target, headers, contentLength: body?.byteLength ?? 0 });
    return send(target.toString(), { method, headers: { ...headers, authorization }, ...(body ? { body: Buffer.from(body) } : {}) });
  };
  let containerReady = false;

  return {
    async open(key, range) {
      return streamOf(await request("GET", blobUrl(key), undefined, rangeHeader(range)), key);
    },
    async putFile(key, path, contentType) {
      const target = blobUrl(key);
      const body = await openAsBlob(path);
      const headers = { "x-ms-date": now().toUTCString(), "x-ms-version": BLOB_VERSION, "content-type": contentType, "x-ms-blob-type": "BlockBlob" };
      const authorization = signAzureBlob(o, { method: "PUT", url: target, headers, contentLength: body.size });
      const res = await send(target.toString(), { method: "PUT", headers: { ...headers, authorization }, body });
      if (!res.ok) throw new Error(`Storage refused the file at ${key} (${res.status})`);
    },
    async remove(key) {
      await removed(await request("DELETE", blobUrl(key)), key);
    },
    async put(key, bytes, contentType) {
      const put = () => request("PUT", blobUrl(key), bytes, { "content-type": contentType, "x-ms-blob-type": "BlockBlob" });
      let res = await put();
      // A new local Azurite has no container yet: make it once, then store the file.
      if (res.status === 404 && !containerReady && res.headers.get("x-ms-error-code") === "ContainerNotFound") {
        const made = await request("PUT", new URL(`${base}/${encodePath(o.container)}?restype=container`));
        if (!made.ok && made.status !== 409) throw new Error(`Storage refused to make the container (${made.status})`);
        containerReady = true;
        res = await put();
      }
      // The key holds IDs only, so it is safe in an error message.
      if (!res.ok) throw new Error(`Storage refused the file at ${key} (${res.status})`);
      containerReady = true;
    },
    async get(key) {
      const res = await request("GET", blobUrl(key));
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Storage could not read ${key} (${res.status})`);
      return { bytes: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get("content-type") ?? "application/octet-stream" };
    },
  };
}

/**
 * The storage named by STORAGE_DRIVER. Production refuses to start without
 * one; local development and tests may run with files kept in memory.
 */
export function storageFromEnv(env: Record<string, string | undefined>): StorageAdapter {
  const driver = env.STORAGE_DRIVER ?? "";
  if (driver === "s3") {
    const need = (k: string) => {
      const v = env[k];
      if (!v) throw new Error(`STORAGE_DRIVER=s3 needs ${k}`);
      return v;
    };
    return s3Storage({
      endpoint: need("STORAGE_ENDPOINT"),
      bucket: need("STORAGE_BUCKET"),
      accessKey: need("STORAGE_ACCESS_KEY"),
      secretKey: need("STORAGE_SECRET_KEY"),
      ...(env.STORAGE_REGION ? { region: env.STORAGE_REGION } : {}),
    });
  }
  if (driver === "azure") {
    const need = (k: string) => {
      const v = env[k];
      if (!v) throw new Error(`STORAGE_DRIVER=azure needs ${k}`);
      return v;
    };
    return azureBlobStorage({
      account: need("AZURE_STORAGE_ACCOUNT"),
      key: need("AZURE_STORAGE_KEY"),
      container: need("STORAGE_CONTAINER"),
      ...(env.AZURE_STORAGE_ENDPOINT ? { endpoint: env.AZURE_STORAGE_ENDPOINT } : {}),
    });
  }
  if (driver === "" && env.NODE_ENV !== "production") return memoryStorage();
  throw new Error(`STORAGE_DRIVER=${driver || "(not set)"} is not a storage this build knows. Use s3 or azure.`);
}
