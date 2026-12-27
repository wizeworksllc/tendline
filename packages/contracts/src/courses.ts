// Building training courses (LMS-05 to LMS-11, D-118): in the office app for the
// agency's own courses, and in the console for the courses Tendline sends to agencies.
// What is being written is a draft (CourseDoc); publishing makes it what people see.
import type { CaptionLanguage, ContentBlock, ContentWarning, LessonKind, Localized, PortalLesson, QuizQuestion, StaffRole, TenantRef } from "./index.ts";

/** A written page: its blocks in each language. English is there as soon as anything is written. */
export type LessonBody = Partial<Record<CaptionLanguage, ContentBlock[]>>;

/** What a lesson's page may hold: the news blocks, without a file to download. */
export const LESSON_BLOCK_KINDS = ["heading", "text", "list", "image", "link"] as const satisfies readonly ContentBlock["kind"][];
export type LessonBlockKind = (typeof LESSON_BLOCK_KINDS)[number];

export const COURSE_LIMITS = {
  name: 120,
  about: 300,
  lessons: 50,
  questions: 10,
  question: 300,
  choice: 200,
  minChoices: 2,
  maxChoices: 5,
  minutes: 240,
  /** A video as it is sent. The copy people watch is smaller. */
  videoBytes: 1024 * 1024 * 1024,
  /** One part of a video. A part that fails is sent again by itself. */
  partBytes: 8 * 1024 * 1024,
  /** Days an upload that stopped is kept, from the last part that arrived, so the person can go on with it. */
  keepDays: 7,
  /** The start of a video the browser reads to know it is the same file again. */
  fingerprintBytes: 1024 * 1024,
  documentBytes: 20 * 1024 * 1024,
  captionBytes: 1024 * 1024,
} as const;

/** What an upload box accepts. The API reads what a file is from its bytes. */
export const COURSE_ACCEPT = {
  video: "video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm",
  document: "application/pdf,.pdf",
  captions: ".vtt,.srt,text/vtt",
  image: "image/jpeg,image/png,image/webp",
} as const;

export const COURSE_FILE_KINDS = ["video", "document", "image", "captions"] as const;
export type CourseFileKind = (typeof COURSE_FILE_KINDS)[number];
/** uploading: parts are arriving. waiting: all here. processing: the copy that plays everywhere is being made. */
export const COURSE_FILE_STATES = ["uploading", "waiting", "processing", "ready", "failed"] as const;
export type CourseFileState = (typeof COURSE_FILE_STATES)[number];
/** Why a video could not be used. */
export const COURSE_FILE_ERRORS = ["not_a_video", "too_long", "stopped", "broken"] as const;
export type CourseFileError = (typeof COURSE_FILE_ERRORS)[number];

export interface CourseFileInfo {
  id: string;
  kind: CourseFileKind;
  state: CourseFileState;
  error: CourseFileError | null;
  bytes: number;
  /** A video's length. */
  seconds: number | null;
  /** How much of an upload has arrived, 0 to 100. */
  percent: number;
  /** The lesson had another video before this one, to go back to. */
  hasOld: boolean;
  /** An upload not finished: when what arrived is cleared away (ISO time). Null for any other file. */
  keepUntil: string | null;
}

/** One lesson as it is written. Its ID is the lesson's own once published, so progress stays with it. */
export interface CourseDocLesson {
  id: string;
  kind: LessonKind;
  /** Empty until the person names it. */
  title: { en: string; es?: string };
  summary: Partial<Localized>;
  /** Minutes to read a PDF, when the person says so. A video's come from the video, a page's from its words. */
  minutes: number | null;
  /** The video's or PDF's file (CourseFileInfo). */
  file: string | null;
  captions: Partial<Record<CaptionLanguage, string>>;
  body: LessonBody;
  quiz: QuizQuestion[];
}

/** A course as it is written. */
export interface CourseDoc {
  title: Localized;
  summary: Partial<Localized>;
  lessons: CourseDocLesson[];
}

/**
 * Where a course is. live: people can be given it, and everything is in both languages.
 * no_spanish: live, with words missing in Spanish. changed: live, with saved changes nobody
 * sees yet. draft: never published. retired: put away.
 */
export const COURSE_STATUSES = ["live", "no_spanish", "changed", "draft", "retired"] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

/** The tabs of the Training list. */
export const COURSE_VIEWS = ["all", "drafts", "retired"] as const;
export type CourseView = (typeof COURSE_VIEWS)[number];

/** One row of the Training list, in the office and in the console. */
export interface CourseSummary {
  id: string;
  title: Localized;
  summary: Localized | null;
  status: CourseStatus;
  /** Made by Tendline and sent to this agency (LMS-10). */
  byTendline: boolean;
  lessons: number;
  minutes: number;
  /** Open assignments, and how many of those are finished, among the people this person sees. */
  assigned: number;
  finished: number;
  /** The day it last changed on the reader's clock, and who changed it; null for a Tendline course. */
  changedOn: string;
  changedBy: string | null;
  /** What still has to be done before a draft can be published; 0 for one that is live. */
  unfinished: number;
}

/** GET /api/v1/courses. Someone who may not build courses gets the live ones only. */
export interface Courses {
  items: CourseSummary[];
  canBuild: boolean;
}

/** POST /api/v1/courses: a new, empty course, or a copy of one of the agency's own. */
export interface CourseInput {
  title: string;
  about: string | null;
  copyOf: string | null;
}

/** PATCH .../draft: the course's own words. */
export interface CourseWordsInput {
  title: Localized;
  summary: Partial<Localized>;
}

/** PUT .../draft/lessons/:lessonId: a lesson's words and questions. Its files are kept when they are uploaded. */
export interface LessonInput {
  title: Localized;
  summary: Partial<Localized>;
  minutes: number | null;
  body: LessonBody;
  quiz: QuizQuestion[];
}

/** What a save returns: anything in the words that looks like a client's name or ID (CONTENT-07). */
export interface LessonSaved {
  warnings: ContentWarning[];
}

/** Whether a lesson can go out: its file is still coming, or something is missing. */
export const LESSON_READINESS = ["ready", "uploading", "preparing", "unfinished"] as const;
export type LessonReadiness = (typeof LESSON_READINESS)[number];

/** What is missing. The first list must be done before publishing; the second can wait. */
export const COURSE_MUST = ["no_lessons", "no_name", "uploading", "preparing", "file_failed", "no_file", "no_words"] as const;
export const COURSE_CAN_WAIT = ["no_captions", "no_spanish_captions", "no_spanish_name", "no_spanish_lessons"] as const;
export type CourseGapCode = (typeof COURSE_MUST)[number] | (typeof COURSE_CAN_WAIT)[number];
export interface CourseGap {
  code: CourseGapCode;
  must: boolean;
  /** The lesson it is about (the first one, when it is about several); null when it is about the course. */
  lessonId: string | null;
  position: number | null;
  /** uploading: how much has arrived, 0 to 100. */
  percent: number | null;
  /** no_spanish_lessons: how many lessons. */
  count: number | null;
}

/** A lesson in the builder: what was written, with what the server knows about its files. */
export interface EditorLesson extends CourseDocLesson {
  /** As people will see it: from the video, the words, or what the person said. */
  length: number | null;
  readiness: LessonReadiness;
  fileInfo: CourseFileInfo | null;
}

/** GET .../draft: the builder's page. The same for an agency's course and a Tendline course. */
export interface CourseEditor {
  id: string;
  status: CourseStatus;
  /** People have, or can be given, an earlier version. */
  published: boolean;
  /** Something is saved that people do not see yet. */
  changed: boolean;
  title: Localized;
  summary: Partial<Localized>;
  lessons: EditorLesson[];
  minutes: number;
  gaps: CourseGap[];
}

/** POST .../draft/lessons/:lessonId/video: start sending a video. */
export interface VideoUploadInput {
  bytes: number;
  /** "No client is in this video, or we have their written consent." */
  consent: true;
  /** SHA-256 of the video's first bytes (COURSE_LIMITS.fingerprintBytes), in hex: says it is the same file when the upload goes on. */
  fingerprint: string;
}
/** POST .../draft/files/:fileId/resume: go on with an upload that stopped, with the same video. */
export interface VideoResumeInput {
  bytes: number;
  fingerprint: string;
}
/** The answer to both: where the parts go, and the parts that are already there. */
export interface VideoUpload {
  id: string;
  parts: number;
  partBytes: number;
  /** Part numbers (from 1) that arrived before. Empty for a new upload. */
  received: number[];
}
/** The answer when a video chosen to go on with is another file (409). */
export const NOT_SAME_VIDEO = "NOT_SAME_VIDEO";

/** GET .../uploads/stopped: the person's own video uploads that stopped before the end (LMS-06). */
export interface StoppedUpload {
  fileId: string;
  courseId: string;
  lessonId: string;
  course: Localized;
  lesson: Localized;
  /** How much arrived, 0 to 99. */
  percent: number;
  /** When what arrived is cleared away (ISO time). */
  keepUntil: string;
}

/** GET .../draft/publish: what publishing does, before it is done. */
export interface CoursePublishPreview {
  /** Never published before. */
  first: boolean;
  /** Lessons added, taken out and changed since the last time, by name. */
  added: Localized[];
  removed: Localized[];
  changed: Localized[];
  /** Lessons with other questions than before: people who already passed do not see them. */
  newQuestions: Localized[];
  /** People taking it now, and people who finished it. */
  taking: number;
  finished: number;
}

/** GET .../preview: the course as a learner sees it, every lesson open. */
export interface CoursePreview {
  id: string;
  title: Localized;
  summary: Localized | null;
  /** The saved draft, not what people have now. */
  draft: boolean;
  byTendline: boolean;
  lessons: PortalLesson[];
  /** The lessons with no file or words to show yet, by ID. */
  notReady: string[];
}

// ---------------------------------------------------------------------------
// Tendline's own courses, in the console (LMS-10, LMS-11)
// ---------------------------------------------------------------------------

/** GET /api/v1/platform/courses. Counts only: never a person's name or answers. Moments are ISO 8601. */
export interface PlatformCourseRow {
  id: string;
  title: Localized;
  summary: Localized | null;
  status: CourseStatus;
  staffRoles: StaffRole[];
  /** Agencies that have it now. */
  agencies: number;
  assigned: number;
  finished: number;
  lessons: number;
  minutes: number;
  unfinished: number;
  changedAt: string;
  changedBy: string | null;
}
export interface PlatformCourses {
  items: PlatformCourseRow[];
  /** Agencies that could have a course: setting up or active. */
  agencies: number;
}

/** Who gets a Tendline course. */
export interface PlatformCourseReach {
  /** Every agency, and each new one. */
  allAgencies: boolean;
  /** With allAgencies off: the agencies that get it. */
  agencyIds: string[];
  /** Staff with one of these roles get it by themselves. Empty: each agency decides who takes it. */
  staffRoles: StaffRole[];
}

export interface PlatformCourseAgency {
  tenant: TenantRef;
  /** It has the course now. */
  sent: boolean;
  /** When it first got it. */
  sentAt: string | null;
  assigned: number;
  finished: number;
}

/** GET /api/v1/platform/courses/:id. */
export interface PlatformCourseDetail {
  id: string;
  title: Localized;
  summary: Localized | null;
  status: CourseStatus;
  published: boolean;
  publishedAt: string | null;
  reach: PlatformCourseReach;
  agencies: PlatformCourseAgency[];
  /** Each live lesson, with how many people did it, of everyone who has the course. */
  lessons: Array<{ id: string; position: number; kind: LessonKind; title: Localized; minutes: number | null; questions: number; done: number }>;
  assigned: number;
}

/** GET /api/v1/platform/courses/:id/reach?all=&agencies=&roles=: how many people would get it by themselves. */
export interface PlatformCourseCount {
  people: number;
  agencies: number;
}

/** What publishing or sending did. An agency that could not be reached gets it from the worker within minutes. */
export interface PlatformCourseSent {
  agencies: number;
  people: number;
  late: number;
}

/** D-161: what the agencies of a Tendline course sort by. */
export const COURSE_AGENCY_SORTS = ["name", "sent", "finished"] as const;
export type CourseAgencySort = (typeof COURSE_AGENCY_SORTS)[number];
