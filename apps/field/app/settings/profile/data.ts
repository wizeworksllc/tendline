import type { Directory, StaffChecklists, StaffDocuments } from "@tendline/contracts";
import { read } from "@/lib/read";

/** STAFF-05, STAFF-06: the person's own files and steps, and how colleagues see them (STAFF-07). */
export async function getProfile() {
  const [documents, checklists, directory] = await Promise.all([read<StaffDocuments>("/me/documents"), read<StaffChecklists>("/me/checklists"), read<Directory>("/directory")]);
  return { documents, checklists, directory };
}
