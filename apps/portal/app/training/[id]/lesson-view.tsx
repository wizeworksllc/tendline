"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LessonView, type LessonViewProps } from "@tendline/ui/lesson-view";
import { finishLesson } from "./actions";

/** PORTAL-04: the shared lesson player, with the portal's addresses and its save action. */
export function PortalLesson(props: Omit<LessonViewProps, "courseBase" | "lessonBase" | "linkAs" | "finish" | "go">) {
  const router = useRouter();
  return (
    <LessonView
      {...props}
      courseBase="/training"
      lessonBase="/lessons"
      linkAs={Link}
      finish={finishLesson}
      go={(href, replace) => {
        if (replace) router.replace(href);
        else router.push(href);
        router.refresh();
      }}
    />
  );
}
