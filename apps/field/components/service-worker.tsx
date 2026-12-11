"use client";

import { useEffect } from "react";

/** VISIT-06: installs the service worker that opens the outbox when there is no signal (public/sw.js). */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
  }, []);
  return null;
}
