// LMS-06 (D-118): the upload addresses under /training/:id/draft that an app sends on
// to the API, each with the methods it takes. Anything else is not found, so the
// apps never pass a browser's address through unread.

const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const ALLOWED: readonly (readonly [RegExp, readonly string[]])[] = [
  [new RegExp(`^lessons/${ID}/(document|media|video)$`), ["POST"]],
  [new RegExp(`^lessons/${ID}/captions/(en|es)$`), ["POST"]],
  [new RegExp(`^files/${ID}/parts/[1-9][0-9]{0,3}$`), ["POST"]],
  [new RegExp(`^files/${ID}/finish$`), ["POST"]],
  [new RegExp(`^files/${ID}/resume$`), ["POST"]],
  [new RegExp(`^files/${ID}$`), ["DELETE"]],
  [new RegExp(`^files/${ID}/content$`), ["GET"]],
];

/** The API's path for this address, or null when the app does not pass it on. */
export function draftPath(courseId: string, path: readonly string[], method: string): string | null {
  const rest = path.join("/");
  if (!new RegExp(`^${ID}$`).test(courseId) || !ALLOWED.some(([shape, methods]) => shape.test(rest) && methods.includes(method))) return null;
  return `${courseId}/draft/${rest}`;
}

const PREVIEWED = new RegExp(`^${ID}/(file|captions/(en|es)|media/${ID})$`);

/** The same for a lesson's files under /training/:id/preview/lessons. */
export function previewPath(courseId: string, path: readonly string[]): string | null {
  const rest = path.join("/");
  return new RegExp(`^${ID}$`).test(courseId) && PREVIEWED.test(rest) ? `${courseId}/preview/lessons/${rest}` : null;
}
