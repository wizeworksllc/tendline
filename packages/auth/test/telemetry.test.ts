// D-124: nothing leaves Tendline that T&K has not approved under the BAA.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { authTelemetryProblem } from "../src/index.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("PLAT-11 D-124: Better Auth sends no usage reports", () => {
  it("allows the setting left out, 0 or false", () => {
    for (const v of [undefined, "", "0", "false", "FALSE"]) expect(authTelemetryProblem({ BETTER_AUTH_TELEMETRY: v }), String(v)).toBeNull();
  });

  it("refuses the setting turned on, and names it", () => {
    for (const v of ["1", "true", "yes"]) expect(authTelemetryProblem({ BETTER_AUTH_TELEMETRY: v }), v).toContain("BETTER_AUTH_TELEMETRY must be 0");
  });

  it("refuses an address to send reports to", () => {
    expect(authTelemetryProblem({ BETTER_AUTH_TELEMETRY_ENDPOINT: "https://telemetry.example.test" })).toContain("BETTER_AUTH_TELEMETRY_ENDPOINT");
  });

  it("is off in the code, checked before Better Auth starts, and off in the API image", () => {
    const src = read("../src/index.ts");
    expect(src).toContain("telemetry: { enabled: false }");
    expect(src.indexOf("authTelemetryProblem(process.env)")).toBeLessThan(src.indexOf("return betterAuth("));
    expect(read("../../../apps/api/Dockerfile")).toMatch(/BETTER_AUTH_TELEMETRY=0/);
  });
});
