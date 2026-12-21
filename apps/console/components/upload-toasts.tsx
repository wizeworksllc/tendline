"use client";
// LMS-06: the video upload toasts, with this app's router, so "Open lesson" and
// "Finish upload" open the page without a reload (a reload would stop the upload).
import { usePathname, useRouter } from "next/navigation";
import type { Lang } from "@tendline/i18n";
import { UploadToasts } from "@tendline/ui/course-builder/upload-toasts";

export function AppUploadToasts({ lang }: { lang: Lang }) {
  const router = useRouter();
  const path = usePathname();
  return <UploadToasts lang={lang} stoppedAt="/api/stopped-uploads" path={path} go={(href) => router.push(href)} />;
}
