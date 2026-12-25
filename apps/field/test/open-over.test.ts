import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PLAIN_PAGES, plainPage } from "@/lib/plain-pages";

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

  it("TASK-04 a task opens in its place on Tasks, and beside any other page", () => {
    expect(plainPage("/tasks/a", "/tasks")).toBe("/tasks/~/a");
    expect(plainPage("/tasks/a", "/tasks/b")).toBe("/tasks/~/a");
    expect(plainPage("/tasks/a", "/")).toBeNull();
    expect(plainPage("/tasks/a", null)).toBe("/tasks/~/a");
    expect(plainPage("/tasks/new", "/tasks")).toBeNull();
    expect(plainPage("/tasks/a/edit", "/tasks")).toBeNull();
  });

  it("VISIT-21 D-152 a service log opened from its visit's check-out or note is beside Service logs, never on top of a finished screen", () => {
    for (const from of ["/visits/a/check-out", "/visits/a/note", "/visits/a/run", "/visits/~/a/service-log", null]) expect(plainPage("/visits/a/service-log", from), String(from)).toBe("/visits/~/a/service-log");
    for (const from of ["/", "/schedule", "/visits/a", "/service-logs?view=all"]) expect(plainPage("/visits/a/service-log", from), from).toBeNull();
    expect(plainPage("/visits/a/service-log/edit", null)).toBeNull();
  });
});
