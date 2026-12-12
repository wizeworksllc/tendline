import { describe, expect, it } from "vitest";
import { modelFromEnv, testModel } from "../src/index.ts";

describe("PLAT-10 AI models", () => {
  it("has no model without a driver, and refuses the test model in production or an unknown one", () => {
    expect(modelFromEnv({})).toBeNull();
    expect(modelFromEnv({ MODEL_DRIVER: "test" })?.name).toBe("test");
    expect(() => modelFromEnv({ MODEL_DRIVER: "test", NODE_ENV: "production" })).toThrow(/development only/);
    expect(() => modelFromEnv({ MODEL_DRIVER: "oracle" })).toThrow(/not a known model/);
  });

  it("CLIENT-08 the test model finds a short long answer and a behavior with no count", async () => {
    const m = testModel();
    const input = JSON.stringify({
      fields: [
        { key: "summary", label: "Session summary", kind: "long_text" },
        { key: "behavior", label: "Behavior observed", kind: "long_text" },
      ],
      answers: { summary: "Went well.", behavior: "Some yelling. It stopped. We moved on. All good." },
    });
    const out = JSON.parse(await m.json({ task: "note_check", system: "", input })) as { findings: { field: string }[] };
    expect(out.findings.map((f) => f.field)).toEqual(["summary", "behavior"]);
  });

  it("REF-08 the test model reads Label: value lines", async () => {
    const out = JSON.parse(await testModel().json({ task: "referral_extract", system: "", input: "First name: Ana\nLast name: Sample\nDOB: 2019-04-02\nUCI: 1234567" }));
    expect(out).toMatchObject({ clientFirstName: "Ana", clientLastName: "Sample", dateOfBirth: "2019-04-02", uci: "1234567", reason: null });
  });

  it("VISIT-13 the test model puts the transcript in the first long field", async () => {
    const input = JSON.stringify({ fields: [{ key: "mood", kind: "choice" }, { key: "summary", kind: "long_text" }], transcript: "We practiced." });
    expect(JSON.parse(await testModel().json({ task: "voice_note", system: "", input }))).toEqual({ answers: { summary: "We practiced." } });
  });
});
