import type { PublicSite } from "@tendline/contracts";
import { requestHost } from "./api";

/**
 * The staff app's sign-in address (WEB-04). Locally every app has its own
 * port, so the staff app's port goes on; a real address has none.
 */
export async function staffHref(site: PublicSite): Promise<string | null> {
  if (!site.staffHost) return null;
  const here = await requestHost();
  const local = /\.localhost(:\d+)?$/.test(here);
  return local ? `http://${site.staffHost}:${process.env.STAFF_DEV_PORT ?? "3000"}/` : `https://${site.staffHost}/`;
}
