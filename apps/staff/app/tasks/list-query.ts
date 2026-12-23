import { TASK_QUERY } from "@tendline/contracts";

/** The task list's own address query, rebuilt from its known keys only: filters and IDs, never a name. */
export const listQuery = (raw: Record<string, string | undefined>) =>
  new URLSearchParams(TASK_QUERY.flatMap((k) => (raw[k] ? [[k, raw[k]!]] : []))).toString();
