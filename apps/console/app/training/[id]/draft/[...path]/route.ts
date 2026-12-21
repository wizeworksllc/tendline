// LMS-06: a draft's uploads and files, sent on to the API as they arrive. Only the
// builder's own addresses pass (@tendline/ui/course-builder/calls).
import { sendDraftOn } from "@tendline/ui/course-builder/calls";
import { apiRaw } from "@/lib/api";

type Ctx = { params: Promise<{ id: string; path: string[] }> };

async function onward(req: Request, { params }: Ctx) {
  const { id, path } = await params;
  return sendDraftOn(req, "/platform/courses", apiRaw, id, path);
}

export { onward as DELETE, onward as GET, onward as POST };
