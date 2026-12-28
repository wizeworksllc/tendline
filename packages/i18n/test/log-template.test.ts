import { describe, expect, it } from "vitest";
import { logTemplateText } from "../src/index.ts";

describe("VISIT-34 the template named on a service log", () => {
  it("names the kind of service and the version", () => {
    expect(logTemplateText({ kind: "crisis", version: 2, newest: 2 }, "en")).toEqual({ label: "Log template:", name: "Crisis behavior management (version 2)", kept: null });
    expect(logTemplateText({ kind: "consulting", version: 0, newest: 0 }, "en").name).toBe("Behavior consulting (standard form)");
    expect(logTemplateText({ kind: null, version: 0, newest: 0 }, "en").name).toBe("Standard form");
  });

  it("says a submitted log keeps its version once the template changed", () => {
    expect(logTemplateText({ kind: "fbs", version: 2, newest: 3 }, "en").kept).toBe("Version 3 is newer. This log keeps version 2.");
    expect(logTemplateText({ kind: "fbs", version: 0, newest: 1 }, "es").kept).toBe("La versión 1 es más nueva. Este registro conserva el formulario estándar.");
  });
});
