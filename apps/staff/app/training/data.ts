import { cache } from "react";
import type { CourseDetail, Courses } from "@tendline/contracts";
import { courseCalls } from "@tendline/ui/course-builder/calls";
import { api } from "@/lib/api";

/** LMS-01, LMS-05: the agency's courses, with how many people have each. Someone who builds them gets drafts too. */
export async function listCourses(): Promise<Courses> {
  const res = await api("/courses");
  if (!res.ok) throw new Error(`GET /courses failed with ${res.status}`);
  return (await res.json()) as Courses;
}

/** One course with its lessons and who has it, or null when there is none with that ID. The API audits the read. */
export const getCourse = cache(async (id: string): Promise<CourseDetail | null> => {
  const res = await api(`/courses/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /courses/:id failed with ${res.status}`);
  return (await res.json()) as CourseDetail;
});

const calls = courseCalls("/courses", api);

/** LMS-05: the course as it is being written; null when there is none this person may write. */
export const getDraft = cache(calls.editor);
/** LMS-08: the course as its learners see it. */
export const getPreview = cache(calls.preview);
