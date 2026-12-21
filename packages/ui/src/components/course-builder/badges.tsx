import { Badge } from "@wizeworks/silicaui-react";
import type { CourseStatus, LessonKind, LessonReadiness } from "@tendline/contracts";
import { courseBuilderWords, type Lang } from "@tendline/i18n";
import { AlertTriangle, CircleCheck, Clock, FileText, FileType, Hourglass, Upload, Video, type LucideIcon } from "../../icons";

type Look = { color: "success" | "info" | "warning" | "neutral"; icon: LucideIcon | null };

const STATUS: Record<CourseStatus, Look> = {
  live: { color: "success", icon: CircleCheck },
  no_spanish: { color: "warning", icon: AlertTriangle },
  changed: { color: "info", icon: Clock },
  draft: { color: "neutral", icon: null },
  retired: { color: "neutral", icon: null },
};
const READINESS: Record<LessonReadiness, Look> = {
  ready: { color: "success", icon: CircleCheck },
  uploading: { color: "info", icon: Upload },
  preparing: { color: "info", icon: Hourglass },
  unfinished: { color: "warning", icon: AlertTriangle },
};

function State({ look, text }: { look: Look; text: string }) {
  const Icon = look.icon;
  return (
    <Badge color={look.color} variant="soft" className="shrink-0 whitespace-nowrap">
      {Icon && <Icon aria-hidden />}
      {text}
    </Badge>
  );
}

/** Where a course is (D-62: one or two words). */
export function CourseBadge({ status, lang }: { status: CourseStatus; lang: Lang }) {
  return <State look={STATUS[status]} text={courseBuilderWords(lang).status[status]} />;
}

/** Whether a lesson can go out. */
export function LessonBadge({ readiness, lang }: { readiness: LessonReadiness; lang: Lang }) {
  return <State look={READINESS[readiness]} text={courseBuilderWords(lang).readiness[readiness]} />;
}

export const LESSON_ICON: Record<LessonKind, LucideIcon> = { video: Video, page: FileText, document: FileType };
