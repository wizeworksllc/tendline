"use client";

import { useEffect } from "react";
import type { CourseEditor } from "@tendline/contracts";

const EVERY = 5000;

/** Asks again every few seconds while a video is on its way, and only while the page is on screen. */
export function useWatchVideos(course: CourseEditor, refresh: () => void): void {
  const waiting = course.lessons.some((l) => l.readiness === "uploading" || l.readiness === "preparing");
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), EVERY);
    return () => clearInterval(timer);
  }, [waiting, refresh]);
}
