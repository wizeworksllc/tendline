// D-139: every list filter has an All choice that hides nothing. That view goes
// back to the start, so it comes a page at a time; the others stay one list.
import type { Context } from "hono";
import { ALL_VIEW_PAGE } from "@tendline/contracts";
import type { Env } from "./http.ts";

/** What to read for `view`: a page of the `all` view (`?page=`, never past the last), or the first `max` rows of any other. */
export function allPage(c: Context<Env>, view: string, total: number, max = 500): { page: number; limit: number; offset: number } {
  if (view !== "all") return { page: 1, limit: max, offset: 0 };
  const asked = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
  const page = Math.min(asked, Math.max(1, Math.ceil(total / ALL_VIEW_PAGE)));
  return { page, limit: ALL_VIEW_PAGE, offset: (page - 1) * ALL_VIEW_PAGE };
}
