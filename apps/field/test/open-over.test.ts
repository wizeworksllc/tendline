import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { opensPanel, PANEL_RECORDS, PLAIN_PAGES, plainPage } from "@/lib/plain-pages";

const app = fileURLToPath(new URL("../app", import.meta.url)).replaceAll("\\", "/");
const routes = readdirSync(app, { recursive: true, encoding: "utf8" })
  .map((p) => `/${p.replaceAll("\\", "/")}`)
  .filter((p) => /\/page\.tsx$/.test(p))
  .map((p) => p.replace(/\/[^/]+$/, ""));
const OVER = /^\/@\w+\/\(\.\)/;
const over = routes.filter((p) => OVER.test(p)).map((p) => p.replace(OVER, "/"));
const pages = routes.filter((p) => !p.startsWith("/@")).map((p) => p.replace(/\/\([^)]+\)/g, ""));

describe("PLAT-08 D-152 what opens over a page", () => {
  it("PLAT-08 keeps every page with the same address shape as a record in its own folder", () => {
    // A page a record's address would catch, so its link would open the record's panel.
    const caught = pages.filter((p) => !p.endsWith("]") && !over.includes(p) && over.some((o) => o.endsWith("]") && new RegExp(`^${o.replace(/\[\w+\]/g, "[^/]+")}$`).test(p)));
    expect(caught).toEqual([]);
    expect(PLAIN_PAGES.filter((p) => !pages.includes(plainPage(p, null)!))).toEqual([]);
    expect(pages.filter((p) => p.includes("/~/") && !p.includes("[")).map((p) => p.replace("/~", "")).sort()).toEqual([...PLAIN_PAGES].sort());
  });

  it("PLAT-08 every address that opens over a page is also a page", () => {
    expect(over.filter((o) => !pages.includes(o))).toEqual([]);
  });

  it("PLAT-08 D-172 a click on the page knows every record that opens in the side panel, and no other page", () => {
    const panels = routes.filter((p) => p.startsWith("/@panel/(.)")).map((p) => p.replace(OVER, "/"));
    expect([...PANEL_RECORDS].sort()).toEqual(panels.sort());
    expect(panels.filter((p) => !opensPanel(p.replace(/\[\w+\]/g, "a1")))).toEqual([]);
    const addresses = pages.map((p) => p.replace("/~", ""));
    expect(addresses.filter((p) => !p.includes("[") && opensPanel(p))).toEqual([]);
    for (const other of ["/visits/a1/edit", "/visits/new", "/individuals/a1"]) expect(opensPanel(other), other).toBe(false);
  });

  it("TASK-04 a task opens in its place on Tasks, and beside any other page", () => {
    expect(plainPage("/tasks/a", "/tasks")).toBe("/tasks/~/a");
    expect(plainPage("/tasks/a", "/tasks/b")).toBe("/tasks/~/a");
    expect(plainPage("/tasks/a", "/")).toBeNull();
    expect(plainPage("/tasks/a", null)).toBe("/tasks/~/a");
    expect(plainPage("/tasks/new", "/tasks")).toBeNull();
    expect(plainPage("/tasks/a/edit", "/tasks")).toBeNull();
  });

  it("VISIT-21 D-169 a visit opened from its check-out or note is beside Visits, never on top of a finished screen", () => {
    for (const from of ["/visits/a/check-out", "/visits/a/note", "/visits/a/run", "/visits/~/a", null]) expect(plainPage("/visits/a", from), String(from)).toBe("/visits/~/a");
    for (const from of ["/", "/visits", "/visits/week", "/visits/~/month", "/visits/b", "/visits?view=todo"]) expect(plainPage("/visits/a", from), from).toBeNull();
    for (const own of ["/visits/new", "/visits/a/edit"]) expect(plainPage(own, null), own).toBeNull();
  });
});
