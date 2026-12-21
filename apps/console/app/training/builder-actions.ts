"use server";

import { revalidatePath } from "next/cache";
import type { CourseInput, CourseWordsInput, LessonInput, LessonKind } from "@tendline/contracts";
import { courseCalls } from "@tendline/ui/course-builder/calls";
import { api } from "@/lib/api";

// LMS-05, LMS-08: the course builder's steps, for the courses Tendline sends to agencies. Each one is
// the API's to allow or refuse; what it says comes back to the page.

const calls = courseCalls("/platform/courses", api);

/** The list, the course and the builder all show what changed. */
function after<T>(done: T): T {
  revalidatePath("/", "layout");
  return done;
}

export const createCourse = async (input: CourseInput) => after(await calls.create(input));
export const addLesson = async (id: string, kind: LessonKind) => after(await calls.add(id, kind));
export const moveLesson = async (id: string, lessonId: string, by: 1 | -1) => after(await calls.move(id, lessonId, by));
export const removeLesson = async (id: string, lessonId: string) => after(await calls.remove(id, lessonId));
export const saveWords = async (id: string, input: CourseWordsInput) => after(await calls.words(id, input));
export const saveLesson = async (id: string, lessonId: string, input: LessonInput) => after(await calls.save(id, lessonId, input));
export const lookAhead = async (id: string) => calls.look(id);
export const publishCourse = async (id: string) => after(await calls.publish(id));
export const discardChanges = async (id: string) => after(await calls.discard(id));
export const retireCourse = async (id: string) => after(await calls.retire(id));
export const restoreCourse = async (id: string) => after(await calls.restore(id));
