// What a client card's QR code holds: a link to the agency's card page,
// https://<card domain>/c/<token>. The token is random and names no one
// (visit-verification.md, "What's in the QR code").

const TOKEN = /^[A-Z2-7]{26}$/;
const IN_LINK = /\/c\/([A-Z2-7]{26})(?:[/?#]|$)/;

/** The card's token from what the camera read, or null when it is not a card. */
export function tokenFrom(text: string): string | null {
  const s = text.trim();
  if (TOKEN.test(s)) return s;
  return IN_LINK.exec(s)?.[1] ?? null;
}
