// LMS-05 to LMS-08: the course builder's form, sentences and file addresses.
import { describe, expect, it } from "vitest";
import type { CourseDocLesson, CourseGap, CoursePublishPreview } from "@tendline/contracts";
import { courseBuilderWords } from "@tendline/i18n";
import { blankBlock, formOf, inputOf, moved, problemsOf, spanishWritten, withQuestion, withSpanish } from "../src/components/course-builder/draft.ts";
import { gapLine, lessonLine, length, publishLines, runTime, sizeLine } from "../src/components/course-builder/lines.ts";
import { draftPath, previewPath } from "../src/components/course-builder/paths.ts";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const t = courseBuilderWords("en").lesson;
const page: CourseDocLesson = {
  id: A,
  kind: "page",
  title: { en: "A calm start", es: "Un inicio tranquilo" },
  summary: {},
  minutes: null,
  file: null,
  captions: {},
  body: {
    en: [
      { kind: "heading", text: "First" },
      { kind: "list", items: ["One", "Two"] },
      { kind: "link", text: "Read more", href: "https://example.test/" },
      { kind: "image", mediaId: B, alt: "A chart", width: 10, height: 20 },
    ],
  },
  quiz: [{ question: { en: "Which?" }, choices: [{ en: "This" }, { en: "That" }], answer: 1 }],
};

describe("LMS-05 the lesson form", () => {
  it("LMS-05 gives back the lesson it was given", () => {
    const { title, summary, minutes, body, quiz } = page;
    expect(inputOf(formOf(page), "page")).toEqual({ title, summary, minutes, body, quiz });
    expect(problemsOf(formOf(page), "page", t)).toEqual({});
  });

  it("LMS-05 opening the Spanish tab copies the shape, not words, and saves nothing until something is written", () => {
    const form = withSpanish(formOf(page));
    expect(form.blocks.es.map((b) => [b.kind, b.text])).toEqual([["heading", ""], ["list", ""], ["link", ""], ["image", ""]]);
    expect(inputOf(form, "page").body.es).toBeUndefined();
    expect(withSpanish(form)).toBe(form);
    expect(spanishWritten(form, "page")).toBe(false);
  });

  it("LMS-07 the right answer stays the right one when choices move or go", () => {
    const form = formOf(page);
    const [q] = form.questions;
    const turned = { ...form, questions: [{ ...q!, choices: [...q!.choices].reverse() }] };
    expect(inputOf(turned, "page").quiz[0]).toMatchObject({ choices: [{ en: "That" }, { en: "This" }], answer: 0 });
  });

  it("LMS-05 LMS-07 says what is wrong, by the box it is in", () => {
    const form = withQuestion({ ...formOf(page), title: { en: "", es: "" } });
    const problems = problemsOf(form, "page", t);
    expect(problems["title.en"]).toMatchObject({ lang: "en", text: t.needName });
    const asked = form.questions.at(-1)!;
    expect(problems[`question.${asked.key}`]?.text).toBe(t.needQuestion);
    expect(problems[`choice.${asked.choices[0]!.key}`]?.text).toBe(t.needChoice);
    const picture = { ...formOf(page), blocks: { en: [blankBlock("image", 99, { id: B, width: 1, height: 1 })], es: [] } };
    expect(problemsOf(picture, "page", t)["block.99"]?.text).toBe(t.needAlt);
  });

  it("LMS-05 a move past either end changes nothing", () => {
    expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moved(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moved(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });
});

describe("LMS-05 LMS-08 the builder's sentences", () => {
  it("LMS-05 a lesson says its kind, length and questions, or what it has not got", () => {
    expect(lessonLine({ kind: "video", length: 5, file: B, quiz: page.quiz }, "en")).toBe("Video, 5 min, 1 question");
    expect(lessonLine({ kind: "document", length: null, file: null, quiz: [] }, "en")).toBe("PDF, no file yet");
    expect(lessonLine({ kind: "page", length: null, file: null, quiz: [] }, "en")).toBe("Written page, no words yet");
    expect(length(65, "en")).toBe("1 hr 5 min");
    expect(runTime(278, "en")).toBe("4 min 38s");
  });

  it("LMS-06 this tab's own upload is ahead of the server's count", () => {
    const gap: CourseGap = { code: "uploading", must: true, lessonId: A, position: 2, percent: 10, count: null };
    expect(gapLine(gap, "en").text).toBe("10 percent is done.");
    expect(gapLine(gap, "en", 64)).toMatchObject({ text: "64 percent is done.", lessonId: A, must: true });
  });

  it("LMS-08 the line under the name says who can see what", () => {
    const at = (published: boolean, changed: boolean) => sizeLine({ lessons: [], minutes: 0, published, changed }, "en");
    expect(at(false, false)).toContain("Nobody can see it until you publish.");
    expect(at(true, true)).toContain("People see your changes after you publish.");
    expect(at(true, false)).toContain("This is what people see now.");
  });

  it("LMS-08 publishing says each effect and ends with what does not change", () => {
    const look: CoursePublishPreview = { first: false, added: [{ en: "After a hard moment" }], removed: [], changed: [], newQuestions: [], taking: 3, finished: 5 };
    for (const lang of ["en", "es"] as const) {
      const lines = publishLines(look, lang);
      expect(lines[0]).toMatchObject({ tone: "main" });
      expect(lines[0]!.result).toContain("After a hard moment");
      expect(lines.at(-1)).toMatchObject({ tone: "none" });
      expect(publishLines({ ...look, added: [], finished: 0 }, lang)).toHaveLength(2);
      expect(publishLines({ ...look, first: true }, lang).at(-1)!.tone).toBe("none");
    }
  });
});

describe("LMS-06 the file addresses an app passes on", () => {
  it("LMS-06 passes the builder's own addresses, each with its method", () => {
    expect(draftPath(A, ["lessons", B, "video"], "POST")).toBe(`${A}/draft/lessons/${B}/video`);
    expect(draftPath(A, ["files", B, "parts", "12"], "POST")).toBe(`${A}/draft/files/${B}/parts/12`);
    expect(draftPath(A, ["files", B, "content"], "GET")).toBe(`${A}/draft/files/${B}/content`);
    expect(previewPath(A, [B, "captions", "es"])).toBe(`${A}/preview/lessons/${B}/captions/es`);
  });

  it("LMS-06 passes nothing else on", () => {
    expect(draftPath(A, ["lessons", B, "video"], "DELETE")).toBeNull();
    expect(draftPath(A, ["..", "publish"], "POST")).toBeNull();
    expect(draftPath("x", ["files", B, "content"], "GET")).toBeNull();
    expect(draftPath(A, ["files", B, "parts", "0"], "POST")).toBeNull();
    expect(previewPath(A, [B, "captions", "fr"])).toBeNull();
    expect(previewPath(A, ["..", B, "file"])).toBeNull();
  });
});
