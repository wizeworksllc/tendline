// PLAT-03 (D-165): the requests that leave no audit row on purpose, each with why.
const EXEMPT: readonly (readonly [method: string, path: string, why: string])[] = [
  // A person's own screen: nobody else's data changes.
  ["GET", "/me/pins", "Initials and services only (NAV-08); opening the individual is logged"],
  ["PUT", "/me/pins/:id", "The reader's own shortcuts"],
  ["DELETE", "/me/pins/:id", "The reader's own shortcuts"],
  ["PATCH", "/me/preferences", "The reader's own language and choices"],
  ["POST", "/me/whats-new/read", "The reader's own read mark"],
  ["POST", "/me/notifications/read", "The reader's own read mark"],
  ["GET", "/content/:id", "The reader's own read mark on news; it names no individual"],
  // Set up by the server on first use, with fixed values.
  ["GET", "/me/time", "Adds the starting kinds of time once"],
  ["GET", "/me/time-off", "Adds the starting kinds of time off once"],
  // Logged another way.
  ["GET", "/settings/audit", "One row for ten minutes of reading the log"],
  ["POST", "/settings/audit/search", "One row for ten minutes of reading the log"],
  ["POST", "/courses/:id/draft/files/:id/parts/*", "One part of a video: its start and its arrival are logged"],
  ["POST", "/platform/courses/:id/draft/lessons", "One row for ten minutes of work on a course draft"],
  ["PUT", "/platform/courses/:id/draft/lessons/:id", "One row for ten minutes of work on a course draft"],
  ["PUT", "/platform/courses/:id/reach", "A draft: one row for ten minutes of work. A live one: a row for each sending, when who gets it changes"],
  ["POST", "/auth/text/send", "Counts a text for the Usage page; the sign-in that follows is logged"],
  // Sent again with nothing new.
  ["PATCH", "/platform/tenants/:id", "The same values sent again; each value that changes is a row (operator-audit.test.ts)"],
  ["POST", "/public/messages", "The same form sent twice is kept, and logged, once"],
  ["POST", "/telephony/inbound", "The phone provider asking twice about one call"],
];

const matches = (pattern: string, path: string) => (pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : pattern === path);

export const auditExempt = (method: string, path: string): boolean => EXEMPT.some(([m, p]) => m === method && matches(p, path));
