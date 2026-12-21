import { cache } from "react";
import type { PlatformCourseDetail, PlatformCourses } from "@tendline/contracts";
import { courseCalls } from "@tendline/ui/course-builder/calls";
import { api, getJson } from "@/lib/api";

/** LMS-10: every course Tendline makes, with counts only. */
export async function listCourses(): Promise<PlatformCourses> {
  const page = await getJson<PlatformCourses>("/platform/courses");
  if (!page) throw new Error("GET /platform/courses returned nothing");
  return page;
}

export const getCourse = cache((id: string) => getJson<PlatformCourseDetail>(`/platform/courses/${encodeURIComponent(id)}`));

const calls = courseCalls("/platform/courses", api);

/** LMS-05: the course as it is being written; null when there is none, or this operator may only look. */
export const getDraft = cache(calls.editor);
/** LMS-08: the course as its learners see it. */
export const getPreview = cache(calls.preview);
