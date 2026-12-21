import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { PortalLesson } from "@tendline/contracts";
import { LessonView } from "../src/components/training/lesson-view";

// PORTAL-04, LMS-02: a PDF lesson with questions showed only "I read it", and the API then refused with
// "Answer the question" because the questions never appeared (page review P11).

const pdf = (questions: PortalLesson["questions"]): PortalLesson => ({
  id: "l2",
  position: 2,
  kind: "document",
  title: { en: "Your voice and your space", es: "Su voz y su espacio" },
  summary: null,
  minutes: 1,
  captions: [],
  body: null,
  questions,
  state: "open",
  doneOn: null,
});

const render = (lesson: PortalLesson) =>
  renderToStaticMarkup(
    <LessonView lang="en" enrollmentId="e1" lesson={lesson} next={null} doneOn={null} courseBase="/training" lessonBase="/lessons" finish={async () => ({ error: "x" })} go={() => {}}>
      {null}
    </LessonView>,
  );

describe("lesson player: PDF lessons (LMS-02)", () => {
  it("LMS-02 a PDF with questions shows them, and no I read it button", () => {
    const html = render(pdf([{ question: { en: "Where do you stand?", es: "¿Dónde se para?" }, choices: [{ en: "Close", es: "Cerca" }, { en: "To the side", es: "Al lado" }] }]));
    expect(html).toContain("Where do you stand?");
    expect(html).toContain("Then answer the questions below.");
    expect(html).not.toContain(">I read it<");
  });

  it("LMS-02 a PDF without questions keeps I read it", () => {
    const html = render(pdf([]));
    expect(html).toContain(">I read it<");
    expect(html).not.toContain("Then answer the questions below.");
  });
});
