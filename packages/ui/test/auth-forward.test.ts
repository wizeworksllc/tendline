// PLAT-01, PLAT-03 (D-166): what each app passes from the browser's sign-in calls to the API.
import { afterEach, expect, it, vi } from "vitest";
import { IDLE_HEADER, LANG_HEADER } from "@tendline/contracts";
import { forwardAuth } from "../src/components/auth/forward";

afterEach(() => vi.unstubAllGlobals());

it("PLAT-03 passes on that a sign-out was for being idle, and the screen's language, and nothing it was not told to", async () => {
  const sent = vi.fn<(url: string, init: { headers: Headers }) => Promise<Response>>(async () => new Response("{}"));
  vi.stubGlobal("fetch", sent);
  const req = new Request("http://app.demo.localhost/api/v1/auth/sign-out", { method: "POST", headers: { [IDLE_HEADER]: "1", [LANG_HEADER]: "es", "x-other": "1" }, body: "{}" });
  await forwardAuth(req, { api: "http://api/api/v1", host: "app.demo.localhost", path: ["sign-out"] });
  const up = sent.mock.calls[0]![1].headers;
  expect([up.get(IDLE_HEADER), up.get(LANG_HEADER), up.get("x-other")]).toEqual(["1", "es", null]);
});
