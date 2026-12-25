// Server-only: after a change, the pages that show it are drawn again.
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { savesOver } from "@tendline/ui/saves-over";
import { PATH_HEADER } from "./bare";

/** `revalidatePath`, but not for a save from a form over the record it changes: that form refreshes the page once it has closed (D-152). */
export async function changed(path: string, type?: "layout" | "page"): Promise<void> {
  const from = (await headers()).get(PATH_HEADER)?.split("?")[0];
  if (from && savesOver(from)) return;
  revalidatePath(path, type);
}
