import { createHmac } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { azureBlobStorage, courseFileKey, documentKey, memoryStorage, partKey, s3Storage, signAzureBlob, signS3, storageFromEnv, type Fetch } from "../src/index.ts";

const EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

describe("CLIENT-07 file storage", () => {
  it("signs a request exactly as AWS's published Signature Version 4 example", () => {
    // The GET Object example in the S3 API reference, "Signature Calculations for the Authorization Header".
    const headers = signS3(
      { accessKey: "AKIAIOSFODNN7EXAMPLE", secretKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1" },
      { method: "GET", url: new URL("https://examplebucket.s3.amazonaws.com/test.txt"), payloadHash: EMPTY, headers: { Range: "bytes=0-9" }, at: new Date("2013-05-24T00:00:00Z") },
    );
    expect(headers.authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });

  it("keys files by IDs under the agency's own folder", () => {
    expect(documentKey("t1", "c1", "d1")).toBe("tenants/t1/clients/c1/documents/d1");
  });

  it("makes a missing bucket once, then stores the file path-style", async () => {
    const calls: string[] = [];
    let bucket = false;
    const fake: Fetch = async (url, init) => {
      calls.push(`${init.method} ${url}`);
      if (url === "http://minio:9000/tendline") {
        bucket = true;
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: bucket ? 200 : 404 });
    };
    await s3Storage({ endpoint: "http://minio:9000/", bucket: "tendline", accessKey: "a", secretKey: "b", fetch: fake }).put("tenants/t/x", new Uint8Array([1]), "application/pdf");
    expect(calls).toEqual(["PUT http://minio:9000/tendline/tenants/t/x", "PUT http://minio:9000/tendline", "PUT http://minio:9000/tendline/tenants/t/x"]);
  });

  it("reads a file back, and null for one that is not there", async () => {
    const fake: Fetch = async (url) =>
      url.endsWith("/there") ? new Response(new Uint8Array([7, 8]), { headers: { "content-type": "image/png" } }) : new Response(null, { status: 404 });
    const s = s3Storage({ endpoint: "http://minio:9000", bucket: "b", accessKey: "a", secretKey: "s", fetch: fake });
    expect(await s.get("there")).toEqual({ bytes: new Uint8Array([7, 8]), contentType: "image/png" });
    expect(await s.get("gone")).toBeNull();
  });

  it("keeps files in memory for tests, and refuses an unknown driver", async () => {
    const m = memoryStorage();
    await m.put("k", new Uint8Array([1, 2]), "text/plain");
    expect(await m.get("k")).toEqual({ bytes: new Uint8Array([1, 2]), contentType: "text/plain" });
    expect(() => storageFromEnv({ STORAGE_DRIVER: "ftp" })).toThrow(/not a storage/);
    expect(() => storageFromEnv({ NODE_ENV: "production" })).toThrow(/not set/);
  });
});

describe("LMS-06 course videos in storage", () => {
  type Sent = { method: string; url: string; range: string | null; bytes: string };
  /** Answers 206 or 200 with "abc", 404 for a key that ends in "gone", and remembers what was asked. */
  const fake = (sent: Sent[]): Fetch => async (url, init) => {
    const headers = new Headers(init.headers);
    sent.push({ method: init.method!, url, range: headers.get("range"), bytes: init.body ? await new Response(init.body).text() : "" });
    return url.endsWith("/gone") ? new Response(null, { status: 404 }) : new Response(init.method === "GET" ? "abc" : null, { status: init.method === "DELETE" ? 204 : 200 });
  };
  const drivers = {
    s3: (f: Fetch) => s3Storage({ endpoint: "http://minio:9000", bucket: "b", accessKey: "a", secretKey: "s", fetch: f }),
    azure: (f: Fetch) => azureBlobStorage({ account: "sttest", key: AZURITE_KEY, container: "b", fetch: f }),
  };

  it("LMS-06 LMS-10 keeps an agency's course files in its folder, and Tendline's in the platform's", () => {
    expect(courseFileKey("t1", "c1", "f1")).toBe("tenants/t1/courses/c1/files/f1");
    expect(courseFileKey(null, "c1", "f1")).toBe("platform/courses/c1/files/f1");
    expect(partKey("k", 3)).toBe("k.parts/3");
  });

  for (const [name, make] of Object.entries(drivers)) {
    it(`LMS-06 ${name} reads part of a file, sends one from disk and deletes one, twice without harm`, async () => {
      const sent: Sent[] = [];
      const store = make(fake(sent));
      expect(await new Response(await store.open("k", { start: 2, end: 9 })).text()).toBe("abc");
      expect(await store.open("gone")).toBeNull();
      const folder = await mkdtemp(join(tmpdir(), "storage-"));
      await writeFile(join(folder, "v.mp4"), "video");
      await store.putFile("k", join(folder, "v.mp4"), "video/mp4");
      await rm(folder, { recursive: true });
      await store.remove("k");
      await store.remove("gone");
      expect(sent.map((s) => [s.method, s.range, s.bytes])).toEqual([
        ["GET", "bytes=2-9", ""],
        ["GET", null, ""],
        ["PUT", null, "video"],
        ["DELETE", null, ""],
        ["DELETE", null, ""],
      ]);
    });
  }
});

// The well-known Azurite development key, published by Microsoft. Not a secret.
const AZURITE_KEY = "Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==";
const AT = new Date("2026-12-10T18:30:00Z");

describe("CLIENT-07 file storage on Azure Blob", () => {
  it("signs with Shared Key: the fixed lines, the x-ms headers in order, and the resource with its query", () => {
    const url = new URL("https://sttest.blob.core.windows.net/tendline-dev?restype=container&comp=list");
    const headers = { "x-ms-version": "2025-01-05", "x-ms-date": AT.toUTCString(), "Content-Type": "application/pdf" };
    const toSign = [
      "PUT", "", "", "4", "", "application/pdf", "", "", "", "", "", "",
      `x-ms-date:${AT.toUTCString()}\nx-ms-version:2025-01-05\n/sttest/tendline-dev\ncomp:list\nrestype:container`,
    ].join("\n");
    const expected = createHmac("sha256", Buffer.from(AZURITE_KEY, "base64")).update(toSign).digest("base64");
    expect(signAzureBlob({ account: "sttest", key: AZURITE_KEY }, { method: "PUT", url, headers, contentLength: 4 })).toBe(`SharedKey sttest:${expected}`);
  });

  it("stores a block blob under the container, and makes a missing container once", async () => {
    const calls: string[] = [];
    let container = false;
    const fake: Fetch = async (url, init) => {
      const h = init.headers as Record<string, string>;
      calls.push(`${init.method} ${url} ${h["x-ms-blob-type"] ?? ""}`.trim());
      if (url.endsWith("?restype=container")) {
        container = true;
        return new Response(null, { status: 201 });
      }
      return container ? new Response(null, { status: 201 }) : new Response(null, { status: 404, headers: { "x-ms-error-code": "ContainerNotFound" } });
    };
    const s = azureBlobStorage({ account: "devstoreaccount1", key: AZURITE_KEY, container: "tendline", endpoint: "http://azurite:10000/devstoreaccount1/", fetch: fake, now: () => AT });
    await s.put("tenants/t/x", new Uint8Array([1]), "application/pdf");
    expect(calls).toEqual([
      "PUT http://azurite:10000/devstoreaccount1/tendline/tenants/t/x BlockBlob",
      "PUT http://azurite:10000/devstoreaccount1/tendline?restype=container",
      "PUT http://azurite:10000/devstoreaccount1/tendline/tenants/t/x BlockBlob",
    ]);
  });

  it("reads a file back, null for one that is not there, and an error for a refusal", async () => {
    const fake: Fetch = async (url) =>
      url.endsWith("/there")
        ? new Response(new Uint8Array([7, 8]), { headers: { "content-type": "image/png" } })
        : url.endsWith("/locked") ? new Response(null, { status: 403 }) : new Response(null, { status: 404 });
    const s = azureBlobStorage({ account: "sttest", key: AZURITE_KEY, container: "c", fetch: fake });
    expect(await s.get("there")).toEqual({ bytes: new Uint8Array([7, 8]), contentType: "image/png" });
    expect(await s.get("gone")).toBeNull();
    await expect(s.get("locked")).rejects.toThrow("Storage could not read locked (403)");
  });

  it("is picked by STORAGE_DRIVER=azure, which needs the account, key and container", () => {
    expect(() => storageFromEnv({ STORAGE_DRIVER: "azure", AZURE_STORAGE_ACCOUNT: "a", AZURE_STORAGE_KEY: AZURITE_KEY })).toThrow(/STORAGE_CONTAINER/);
    expect(() => storageFromEnv({ STORAGE_DRIVER: "azure", AZURE_STORAGE_ACCOUNT: "a", AZURE_STORAGE_KEY: AZURITE_KEY, STORAGE_CONTAINER: "c" })).not.toThrow();
  });
});
