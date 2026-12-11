// PLAT-11, D-37: the dev HUD gets a copy of each span, scrubbed the same way.
// Synthetic values only.
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { trace } from "@opentelemetry/api";
import { hudExport } from "../src/providers.ts";
import { startProviders } from "../src/providers.ts";

const DEV = { TENDLINE_ENV: "dev", TENDLINE_HUD: "on", TENDLINE_HUD_URL: "http://wizelens-hub:5960/", TENDLINE_HUD_TOKEN: "synthetic-hud-token" };

describe("D-37 where the HUD copy goes", () => {
  it("goes to the hub in dev, with the token", () => {
    expect(hudExport(DEV)).toEqual({ url: "http://wizelens-hub:5960/v1/traces", token: "synthetic-hud-token" });
  });

  it("goes nowhere outside dev, when switched off, or without an address or token", () => {
    expect(hudExport({ ...DEV, TENDLINE_ENV: "staging" })).toBeNull();
    expect(hudExport({ ...DEV, TENDLINE_ENV: "prod" })).toBeNull();
    expect(hudExport({ ...DEV, TENDLINE_HUD: "off" })).toBeNull();
    expect(hudExport({ ...DEV, TENDLINE_HUD_URL: "" })).toBeNull();
    expect(hudExport({ ...DEV, TENDLINE_HUD_TOKEN: undefined })).toBeNull();
  });
});

describe("D-37 the HUD copy is scrubbed", () => {
  const got: { path: string; auth: string; body: string }[] = [];
  let base = "";
  const server = createServer((req: IncomingMessage, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      got.push({ path: req.url ?? "", auth: String(req.headers.authorization ?? ""), body });
      res.writeHead(200, { "content-type": "application/json" }).end("{}");
    });
  });
  beforeAll(async () => {
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it("sends the hub the same scrubbed span as the collector", async () => {
    const env = { ...DEV, TENDLINE_HUD_URL: `${base}/hub`, OTEL_EXPORTER_OTLP_ENDPOINT: `${base}/collector` };
    const saved = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT = env.OTEL_EXPORTER_OTLP_ENDPOINT;
    const providers = startProviders("tendline-test", env);
    const span = trace.getTracer("test").startSpan("GET /api/v1/clients/:id");
    span.setAttribute("http.route", "/api/v1/clients/:id");
    span.setAttribute("client.email", "jordan.reyes@example.test");
    span.setAttribute("url.full", "https://app.example.test/api/v1/clients/9b2c?token=synthetic");
    span.end();
    await providers.stop();
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT = saved;

    const hub = got.find((g) => g.path === "/hub/v1/traces");
    const collector = got.find((g) => g.path.startsWith("/collector"));
    expect(hub?.auth).toBe("Bearer synthetic-hud-token");
    expect(collector?.auth).toBe("");
    expect(hub?.body).toContain("/api/v1/clients/:id");
    expect(hub?.body).not.toContain("jordan.reyes");
    expect(hub?.body).not.toContain("9b2c");
    expect(hub?.body).not.toContain("synthetic-hud-token");
  });
});
