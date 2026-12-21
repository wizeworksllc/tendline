// LMS-08: a preview's video, PDF, captions or picture, sent on from the API.
import { sendPreviewOn } from "@tendline/ui/course-builder/calls";
import { apiRaw } from "@/lib/api";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; path: string[] }> }) {
  const { id, path } = await params;
  return sendPreviewOn(req, "/platform/courses", apiRaw, id, path);
}
