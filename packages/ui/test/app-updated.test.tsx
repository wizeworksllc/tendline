// REL-02 PLAT-08: a page left open across a release. The release case gets its
// own plain words and a Reload; every Next app builds with the commit as its
// deployment id, so a page move after a release reloads on its own.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { appUpdatedWords } from "@tendline/i18n";
import { AppError, AppUpdated, guardAction, guardAppUpdated, isAppUpdated, liveVersion, takeDraft, watchRelease } from "../src/components/app-updated/app-updated";
import { RELEASE_PATH, releaseResponse } from "../src/components/app-updated/release";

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

/** A browser enough for the guard: events, this tab's storage and the page's path. */
function fakeBrowser() {
  const store = new Map<string, string>();
  const events: string[] = [];
  vi.stubGlobal("window", { dispatchEvent: (e: Event) => events.push(e.type) });
  vi.stubGlobal("location", { pathname: "/plans/p1/change" });
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return events;
}

describe("REL-02 page review P07: a button pressed on a page older than the server", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("REL-02 knows Next 16's answer to an old page's action without its header", () => {
    expect(isAppUpdated(new Error("Server Action unavailable."))).toBe(true);
    expect(isAppUpdated(new Error("Server Action unavailable. Try later"))).toBe(false);
  });

  it("REL-02 opens The app was updated and keeps the typed words for after the reload, once", () => {
    const events = fakeBrowser();
    expect(guardAppUpdated(named("UnrecognizedActionError", "x"), { note: "Please add the school" })).toBe(true);
    expect(events).toEqual(["tendline:app-updated"]);
    expect(takeDraft("note")).toBe("Please add the school");
    expect(takeDraft("note")).toBeNull();
  });

  it("REL-02 leaves any other error to the page, and opens nothing", () => {
    const events = fakeBrowser();
    expect(guardAppUpdated(new Error("The Tendline API did not answer"), { note: "x" })).toBe(false);
    expect(events).toEqual([]);
    expect(takeDraft("note")).toBeNull();
  });

  it("REL-02 a guarded form action keeps the form as it was after a release, and throws anything else", async () => {
    fakeBrowser();
    type State = { error: string | null };
    const before: State = { error: null };
    const fails = (e: Error) => async (s: State): Promise<State> => Promise.reject(Object.assign(e, { state: s }));
    await expect(guardAction(fails(named("UnrecognizedActionError", "x")))(before)).resolves.toBe(before);
    await expect(guardAction(fails(new Error("boom")))(before)).rejects.toThrow("boom");
    await expect(guardAction(async (s: State, n: number): Promise<State> => ({ ...s, error: String(n) }))(before, 2)).resolves.toEqual({ error: "2" });
  });

  it("REL-02 every form action in every app goes through guardAction", () => {
    const root = join(fileURLToPath(new URL(".", import.meta.url)), "../../../apps");
    const bare: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name === ".next") continue;
        const path = join(dir, e.name);
        if (e.isDirectory()) walk(path);
        else if (e.name.endsWith(".tsx")) for (const m of readFileSync(path, "utf8").matchAll(/useActionState\((?!guardAction\()/g)) bare.push(`${path}:${m.index}`);
      }
    };
    walk(root);
    expect(bare).toEqual([]);
  });
});

const BUILT = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
const NEWER = "0f9e8d7c6b5a0f9e8d7c6b5a0f9e8d7c6b5a0f9e";

/** The live app answering RELEASE_PATH with this version, and the paths asked for. */
function liveAnswers(version: () => string | null) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (path: string) => {
    asked.push(path);
    return Response.json({ version: version() });
  });
  return asked;
}

/** A tab: in view or not, with its visibilitychange listeners. */
function fakeTab() {
  const listeners = new Set<() => void>();
  const tab = {
    visibilityState: "visible",
    addEventListener: (_: string, f: () => void) => void listeners.add(f),
    removeEventListener: (_: string, f: () => void) => void listeners.delete(f),
    show: () => {
      tab.visibilityState = "visible";
      for (const f of listeners) f();
    },
    listeners,
  };
  vi.stubGlobal("document", tab);
  return tab;
}

describe("REL-16 an open page learns a newer version is live", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("REL-16 each app answers which version is live, never from a cache", async () => {
    vi.stubEnv("NEXT_DEPLOYMENT_ID", BUILT);
    const res = releaseResponse();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ version: BUILT });
    vi.stubEnv("NEXT_DEPLOYMENT_ID", "");
    expect(await releaseResponse().json()).toEqual({ version: null });
  });

  it("REL-16 reads the live version, and nothing when there is no signal or no answer", async () => {
    const asked = liveAnswers(() => NEWER);
    expect(await liveVersion()).toBe(NEWER);
    expect(asked).toEqual([RELEASE_PATH]);
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await liveVersion()).toBeNull();
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    expect(await liveVersion()).toBeNull();
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("boom")));
    await expect(liveVersion()).rejects.toThrow("boom");
  });

  it("REL-16 says so once, when the live version is not the page's own", async () => {
    vi.useFakeTimers();
    fakeTab();
    let live = BUILT;
    const asked = liveAnswers(() => live);
    const onNewer = vi.fn();
    const stop = watchRelease(BUILT, onNewer);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toHaveLength(1);
    expect(onNewer).not.toHaveBeenCalled();

    live = NEWER;
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(onNewer).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(15 * 60_000);
    expect(onNewer).toHaveBeenCalledTimes(1);
    expect(asked).toHaveLength(2);
    stop();
  });

  it("REL-16 a tab out of view does not ask; it asks as soon as it is back", async () => {
    vi.useFakeTimers();
    const tab = fakeTab();
    tab.visibilityState = "hidden";
    const asked = liveAnswers(() => NEWER);
    const onNewer = vi.fn();
    const stop = watchRelease(BUILT, onNewer);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(asked).toEqual([]);
    tab.show();
    await vi.advanceTimersByTimeAsync(0);
    expect(onNewer).toHaveBeenCalledTimes(1);
    stop();
    expect(tab.listeners.size).toBe(0);
  });

  it("REL-16 the toast has its words in Spanish too", () => {
    expect(appUpdatedWords("es").readyTitle).toBe("Hay una versión nueva");
    expect(appUpdatedWords("en").readyText).toBe("Finish what you are typing, then reload.");
  });

  it.each(APPS)("REL-16 %s answers at /release.json and its layout holds UpdateReady", (app) => {
    expect(read(`apps/${app}/app/release.json/route.ts`)).toContain("releaseResponse()");
    expect(read(`apps/${app}/app/layout.tsx`)).toMatch(/<UpdateReady( keepsOutbox)? \/>/);
  });

  it("VISIT-06 the field app's toast says waiting work stays on the device", () => {
    expect(read("apps/field/app/layout.tsx")).toContain("<UpdateReady keepsOutbox />");
  });
});
