// LMS-05 to LMS-08: the rules of building a course.
import { describe, expect, it } from "vitest";
import type { CourseDoc, CourseDocLesson } from "@tendline/contracts";
import { changesOf, copyOf, docOf, gapsOf, lengthOf, liveLessons, readinessOf, statusOf, type CourseFileFacts } from "../src/index.ts";

const file = (id: string, more: Partial<CourseFileFacts> = {}): CourseFileFacts => ({
  id, kind: "video", state: "ready", error: null, contentType: "video/mp4", bytes: 1000, seconds: 241, width: 1280, height: 720, blobKey: `k/${id}`, parts: null, received: [], replaces: null, ...more,
});
const lesson = (id: string, more: Partial<CourseDocLesson> = {}): CourseDocLesson => ({
  id, kind: "video", title: { en: `Lesson ${id}`, es: `Lección ${id}` }, summary: {}, minutes: null, file: null, captions: {}, body: {}, quiz: [], ...more,
});
const doc = (...lessons: CourseDocLesson[]): CourseDoc => ({ title: { en: "Calm mornings", es: "Mañanas tranquilas" }, summary: {}, lessons });
const words = (en: string) => [{ kind: "text" as const, text: en }];
const codes = (d: CourseDoc, files: CourseFileFacts[] = []) => gapsOf(d, files).map((g) => [g.code, g.must, g.position]);

describe("LMS-08 what is missing before a course can go out", () => {
  it("LMS-08 a course with no lessons cannot go out", () => {
    expect(codes(doc())).toEqual([["no_lessons", true, null]]);
  });

  it("LMS-08 a missing name, file or words must be done; captions and Spanish can wait", () => {
    const d = doc(
      lesson("a", { file: "v" }),
      lesson("b", { title: { en: "" } }),
      lesson("c", { kind: "page", title: { en: "Only English" }, body: { en: words("Hello.") } }),
      lesson("d", { kind: "page" }),
    );
    expect(codes(d, [file("v")])).toEqual([
      ["no_name", true, 2],
      ["no_file", true, 2],
      ["no_words", true, 4],
      ["no_captions", false, 1],
      ["no_spanish_lessons", false, 3],
    ]);
  });

  it("LMS-06 a video on its way holds the course back, with how much has arrived", () => {
    const d = doc(lesson("a", { file: "v", captions: { en: "c", es: "c2" } }));
    const at = (more: Partial<CourseFileFacts>) => gapsOf(d, [file("v", more)])[0];
    expect(at({ state: "uploading", parts: 4, received: [1, 2, 3] })).toMatchObject({ code: "uploading", percent: 75 });
    expect(at({ state: "processing" })).toMatchObject({ code: "preparing" });
    expect(at({ state: "failed", error: "not_a_video" })).toMatchObject({ code: "file_failed" });
    expect(at({})).toBeUndefined();
    expect(readinessOf(d.lessons[0]!, file("v", { state: "waiting" }))).toBe("preparing");
  });
});

describe("LMS-05 a course's state and size", () => {
  it("LMS-05 says draft, live, changed, no Spanish or retired", () => {
    const d = doc(lesson("a"));
    const english = { ...d, title: { en: "Calm mornings" } };
    expect(statusOf({ draft: d, live: null, retired: false })).toBe("draft");
    expect(statusOf({ draft: null, live: d, retired: false })).toBe("live");
    expect(statusOf({ draft: d, live: d, retired: false })).toBe("changed");
    expect(statusOf({ draft: null, live: english, retired: false })).toBe("no_spanish");
    expect(statusOf({ draft: d, live: d, retired: true })).toBe("retired");
  });

  it("LMS-05 a video's length is its own, rounded up; a PDF's is what the person said", () => {
    expect(lengthOf(lesson("a"), file("v"))).toBe(5);
    expect(lengthOf(lesson("a", { kind: "document", minutes: 3 }), file("p", { kind: "document", seconds: null }))).toBe(3);
    expect(lengthOf(lesson("a", { kind: "page", body: { en: words("One two three.") } }), undefined)).toBe(1);
  });
});

describe("LMS-08 publishing and copying", () => {
  const picture = { kind: "image" as const, mediaId: "p", alt: "A chart", width: 10, height: 10 };
  const files = [file("v"), file("c", { kind: "captions", seconds: null }), file("p", { kind: "image", seconds: null })];
  const whole = doc(lesson("a", { file: "v", captions: { en: "c" } }), lesson("b", { kind: "page", body: { en: [picture] } }));

  it("LMS-08 what goes out can be read back as the same draft", () => {
    const live = liveLessons(whole, files);
    expect(live[0]).toMatchObject({ position: 1, minutes: 5, fileKey: "k/v", captions: ["en"], captionKeys: { en: "k/c" } });
    expect(live[1]).toMatchObject({ position: 2, fileKey: null, mediaKeys: { p: "k/p" } });
    expect(docOf(whole, live, files)).toEqual(whole);
  });

  it("LMS-08 tells what is new, gone, changed and asked differently, and nothing for the same course", () => {
    const quiz = [{ question: { en: "Which?" }, choices: [{ en: "This" }, { en: "That" }], answer: 0 }];
    const next = doc(lesson("b", { ...whole.lessons[1]!, quiz }), lesson("n"));
    expect(changesOf(whole, next)).toEqual({ first: false, added: [{ en: "Lesson n", es: "Lección n" }], removed: [whole.lessons[0]!.title], changed: [], newQuestions: [whole.lessons[1]!.title] });
    expect(changesOf(whole, whole)).toEqual({ first: false, added: [], removed: [], changed: [], newQuestions: [] });
    expect(changesOf(null, whole).first).toBe(true);
  });

  it("LMS-05 a copy has IDs of its own, everywhere a file is named", () => {
    let n = 0;
    const made = copyOf(whole, "Calm evenings", () => `new${++n}`);
    expect(made.doc.title).toEqual({ en: "Calm evenings" });
    expect(JSON.stringify(made.doc)).not.toMatch(/"(a|b|v|c|p)"/);
    expect([...made.files.keys()].sort()).toEqual(["c", "p", "v"]);
    expect(made.doc.lessons[1]!.body.en![0]).toMatchObject({ mediaId: made.files.get("p") });
  });
});
