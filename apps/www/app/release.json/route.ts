// REL-16: which version is live, for an open page to compare with its own (UpdateReady).
import { releaseResponse } from "@tendline/ui/release";

export const dynamic = "force-dynamic";

export function GET(): Response {
  return releaseResponse();
}
