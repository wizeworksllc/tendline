// What a visit code holds: a link to the agency's visit code page,
// https://<card domain>/c/<token>. The token is random and names no one
// (visit-verification.md, "What's in the QR code").

const TOKEN = /^[A-Z2-7]{26}$/;
const IN_LINK = /\/c\/([A-Z2-7]{26})(?:[/?#]|$)/;

/** The token from what the camera read, or null when it is not a visit code. */
export function tokenFrom(text: string): string | null {
  const s = text.trim();
  if (TOKEN.test(s)) return s;
  return IN_LINK.exec(s)?.[1] ?? null;
}
