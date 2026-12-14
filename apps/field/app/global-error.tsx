"use client";

import { AppError } from "@tendline/ui/app-updated";
import "./globals.css";

/** The layout itself failed. Our own words, not Next's built-in page; after a release, "The app was updated" (REL-02). */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <html>
      <body className="font-sans text-base-content antialiased">
        <AppError error={error} reset={reset} full keepsOutbox />
      </body>
    </html>
  );
}
