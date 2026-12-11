// A course someone was given (LMS-01, LMS-02). Names the course, never the
// client: a family course is about parenting, not about the client's plan.
import type { Template } from "../render.ts";

interface CourseData {
  title: string;
  link: string;
}

export const courseFamily: Template<CourseData> = {
  id: "course-family",
  audience: "family",
  build: ({ title, link }, w, brand) => ({
    subject: w.course.subject(brand.name),
    preheader: w.course.preheader,
    blocks: [
      { kind: "heading", text: w.course.heading },
      { kind: "paragraph", text: w.course.lede(brand.name, title) },
      { kind: "button", label: w.course.button, href: link },
      { kind: "paragraph", text: w.course.signIn, muted: true },
    ],
    why: w.course.whyFamily(brand.name),
  }),
};

export const courseStaff: Template<CourseData> = {
  id: "course-staff",
  audience: "staff",
  build: ({ title, link }, w, brand) => ({
    subject: w.course.subject(brand.name),
    preheader: w.course.preheader,
    blocks: [
      { kind: "heading", text: w.course.heading },
      { kind: "paragraph", text: w.course.lede(brand.name, title) },
      { kind: "button", label: w.course.button, href: link },
    ],
    why: w.course.whyStaff(brand.name),
  }),
};
