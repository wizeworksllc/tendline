import { TASK_LIST_QUERY } from "@tendline/contracts";

/** The task list's own address query, rebuilt from its known keys only: the Show choice, filters and IDs, never a name. */
export const listQuery = (raw: Record<string, string | undefined>) =>
  new URLSearchParams(TASK_LIST_QUERY.flatMap((k) => (raw[k] ? [[k, raw[k]!]] : []))).toString();
