// REL-02 PLAT-08: a page left open across a release. The release case gets its
// own plain words and a Reload; every Next app builds with the commit as its
// deployment id, so a page move after a release reloads on its own.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { appUpdatedWords } from "@tendline/i18n";
import { AppError, AppUpdated, isAppUpdated } from "../src/components/app-updated/app-updated";

const named = (name: string, message: string) => Object.assign(new Error(message), { name });
const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("REL-02 a page left open across a release", () => {
  it("REL-02 knows Next's unknown server action and a missing script file", () => {
    expect(isAppUpdated(named("UnrecognizedActionError", 'Server Action "70e2" was not found on the server.'))).toBe(true);
    expect(isAppUpdated(new Error('Server Action "70e2" was not found on the server. \nRead more: https://nextjs.org/docs/messages/failed-to-find-server-action'))).toBe(true);
    expect(isAppUpdated(named("ChunkLoadError", "Loading chunk 123 failed."))).toBe(true);
    expect(isAppUpdated(new Error("Loading CSS chunk app/layout failed"))).toBe(true);
  });

  it("REL-02 leaves every other error to the page's own error", () => {
    expect(isAppUpdated(new Error("The Tendline API did not answer"))).toBe(false);
    expect(isAppUpdated(named("TypeError", "x is undefined"))).toBe(false);
    expect(isAppUpdated(null)).toBe(false);
    expect(isAppUpdated("Server Action")).toBe(false);
  });

  it("REL-02 says the app was updated, with one Reload button", () => {
    const out = html(<AppUpdated />);
    expect(out).toContain("The app was updated");
    expect(out).toContain("Reload to go on.");
    expect(out.match(/<button/g)).toHaveLength(1);
    expect(out).toMatch(/<button[^>]*>Reload<\/button>/);
    expect(out).not.toContain("this device");
  });

  it("VISIT-06 the field app says work waiting to send stays on the device", () => {
    expect(html(<AppUpdated keepsOutbox />)).toContain("Anything waiting to send stays on this device.");
  });

  it("REL-02 inside the app frame it is no second <main>; alone it is the page", () => {
    expect(html(<AppUpdated />)).not.toContain("<main");
    expect(html(<AppUpdated full />)).toContain("<main");
  });

  it("REL-02 AppError picks the release words for a release error, Try again otherwise", () => {
    expect(html(<AppError error={named("UnrecognizedActionError", "x")} reset={() => {}} />)).toContain("The app was updated");
    const other = html(<AppError error={new Error("boom")} reset={() => {}} />);
    expect(other).toContain("This page couldn’t load");
    expect(other).toMatch(/<button[^>]*>Try again<\/button>/);
  });

  it("REL-02 Spanish has every line, and the buttons stay short", () => {
    for (const lang of ["en", "es"] as const) {
      const w = appUpdatedWords(lang);
      for (const v of Object.values(w)) expect(v.trim().length).toBeGreaterThan(0);
      expect(w.reload.split(" ").length).toBeLessThanOrEqual(3);
      expect(w.tryAgain.split(" ").length).toBeLessThanOrEqual(3);
    }
    expect(appUpdatedWords("es").title).toBe("La aplicación se actualizó");
  });
});

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "../../..");
const read = (p: string) => readFileSync(join(repo, p), "utf8");
const APPS = ["staff", "field", "portal", "console", "site", "www"];

describe("REL-02 every Next app builds with its commit as the deployment id", () => {
  it.each(APPS)("REL-02 %s: next.config, Dockerfile and its own error pages", (app) => {
    expect(read(`apps/${app}/next.config.ts`)).toMatch(/deploymentId: process\.env\.NEXT_DEPLOYMENT_ID/);
    const docker = read(`apps/${app}/Dockerfile`);
    const arg = docker.indexOf("ARG NEXT_DEPLOYMENT_ID");
    expect(arg).toBeGreaterThan(-1);
    expect(arg).toBeLessThan(docker.indexOf(`RUN pnpm --filter @tendline/${app} build`));
    for (const f of ["error.tsx", "global-error.tsx"]) expect(read(`apps/${app}/app/${f}`)).toMatch(/@tendline\/ui\/app-updated/);
  });

  it("REL-02 the release passes the commit to the image build", () => {
    expect(read(".github/workflows/release.yml")).toContain("build-args: NEXT_DEPLOYMENT_ID=${{ needs.target.outputs.commit }}");
  });
});
