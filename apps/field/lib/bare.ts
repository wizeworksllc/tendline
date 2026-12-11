// PLAT-01: the sign-in pages draw their own frame with no sidebar. proxy.ts
// marks those requests with this header; the root layout reads it.
export const BARE_HEADER = "x-tendline-bare";

/** The page the browser asked for, so sign-in and two-step setup can return to it. Set by proxy.ts only. */
export const PATH_HEADER = "x-tendline-path";
