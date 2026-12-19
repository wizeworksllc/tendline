import { notFound } from "next/navigation";
import { api } from "./api";

/** One answer from the API, or an error that names the path without any ID in it. */
export async function read<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new Error(`GET ${path.split("?")[0]!.replace(/[0-9a-f-]{36}/g, ":id")} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** One record, or the Not found page when it is gone or not this person's to see. */
export async function readOne<T>(path: string): Promise<T> {
  const res = await api(path);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET ${path.split("?")[0]!.replace(/[0-9a-f-]{36}/g, ":id")} failed with ${res.status}`);
  return (await res.json()) as T;
}
