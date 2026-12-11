import type { PublicSite } from "@tendline/contracts";
import { requestHost } from "./api";

/**
 * The sign-in addresses of the staff app and the family portal (WEB-04).
 * Locally every app has its own port, so that port goes on; a real address has none.
 */
async function href(host: string | null, devPort: string): Promise<string | null> {
  if (!host) return null;
  const here = await requestHost();
  const local = /\.localhost(:\d+)?$/.test(here);
  return local ? `http://${host}:${devPort}/` : `https://${host}/`;
}

export const staffHref = (site: PublicSite) => href(site.staffHost, process.env.STAFF_DEV_PORT ?? "3000");
export const portalHref = (site: PublicSite) => href(site.portalHost, process.env.PORTAL_DEV_PORT ?? "3003");
