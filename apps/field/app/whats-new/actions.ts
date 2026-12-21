"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

/** REL-18: this release and the ones before it are read, and the count on the person's name goes. */
export async function readWhatsNew(version: string): Promise<void> {
  const res = await api("/me/whats-new/read?app=field", { method: "POST", body: JSON.stringify({ version }) });
  if (!res.ok) throw new Error(`POST /me/whats-new/read failed with ${res.status}`);
  revalidatePath("/", "layout");
}
