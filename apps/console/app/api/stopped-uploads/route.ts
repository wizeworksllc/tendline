// LMS-06: the person's own video uploads that stopped, for the note after sign-in.
import { sendStoppedOn } from "@tendline/ui/course-builder/calls";
import { apiRaw } from "@/lib/api";

export const GET = () => sendStoppedOn("/platform/courses", apiRaw);
