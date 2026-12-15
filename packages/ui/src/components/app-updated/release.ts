/**
 * REL-16: which version is live, for an open page to compare with its own
 * (UpdateReady). Each app answers it at RELEASE_PATH. The request carries no
 * version mark, so Caddy sends it to the live app, never the previous one.
 * The dot keeps the apps' proxies (sign-in and the rest) off it.
 */
export const RELEASE_PATH = "/release.json";

/** The answer at RELEASE_PATH: this build's commit, or null in local development. */
export function releaseResponse(): Response {
  return Response.json({ version: process.env.NEXT_DEPLOYMENT_ID || null }, { headers: { "Cache-Control": "no-store" } });
}
