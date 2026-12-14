"use client";

import { AppError } from "@tendline/ui/app-updated";

/** A page that failed inside the site's header and footer. After a release, a page left open says "The app was updated" with Reload (REL-02). */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  return <AppError error={error} reset={reset} />;
}
