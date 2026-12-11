// PLAT-11: what may leave the app. Traces and metrics carry IDs, routes,
// methods, status codes and timings. Anything that could carry a person's
// words, contact details, a query string or a credential is removed here,
// before export. The collector removes the same keys again as a second guard
// (deploy/k8s/platform/base/collector/config.yaml).

import type { Attributes, AttributeValue } from "@opentelemetry/api";

/** Keys removed whatever their value. */
const DROP_KEYS: RegExp[] = [
  // Headers carry cookies, tokens and forwarded addresses.
  /^http\.(request|response)\.header\./,
  // A URL can carry a query string or a token in its path (/c/<token>). The route template stays.
  /^url\.(full|query|path|original|fragment)$/,
  /^http\.(url|target)$/,
  // Query text carries values.
  /^db\.(statement|query\.text|query\.parameter\..*)$/,
  // Who sent the request.
  /^enduser\./,
  /^user\./,
  /^client\.(address|port)$/,
  /^http\.client_ip$/,
  /^network\.peer\.address$/,
  /^net\.(peer|sock\.peer)\.(name|addr|ip)$/,
  // An error's message and stack can repeat the values that broke it.
  /^exception\.(message|stacktrace)$/,
];

/** The last part of a key that names a person's details or a secret. */
const DROP_LAST: ReadonlySet<string> = new Set([
  "email",
  "phone",
  "address",
  "street",
  "first_name",
  "last_name",
  "full_name",
  "dob",
  "birth_date",
  "uci",
  "ssn",
  "note",
  "notes",
  "body",
  "password",
  "token",
  "secret",
  "cookie",
  "authorization",
]);

/** Values that look like contact details or a credential, wherever they show up. */
const LOOKS_PRIVATE: RegExp[] = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/, // an email address
  /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/, // a US phone number
  /\b\d{3}-\d{2}-\d{4}\b/, // a social security number
  /[?&][^=\s]+=/, // a query string
  /\bbearer\s+\S+/i,
];

export const REMOVED = "[removed]";

/** True when the key is never exported. */
export function dropsKey(key: string): boolean {
  if (DROP_KEYS.some((r) => r.test(key))) return true;
  const last = key.split(".").pop()!.toLowerCase();
  return DROP_LAST.has(last);
}

function cleanValue(value: AttributeValue): AttributeValue {
  if (typeof value === "string") return LOOKS_PRIVATE.some((r) => r.test(value)) ? REMOVED : value;
  if (Array.isArray(value)) return value.map((v) => (typeof v === "string" && LOOKS_PRIVATE.some((r) => r.test(v)) ? REMOVED : v)) as AttributeValue;
  return value;
}

/** A copy of the attributes with every private key removed and every private-looking value replaced. */
export function scrubAttributes(attrs: Attributes): Attributes {
  const out: Attributes = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || dropsKey(key)) continue;
    out[key] = cleanValue(value);
  }
  return out;
}

/** A span or metric name without a query string and without contact details. */
export function scrubName(name: string): string {
  const path = name.split("?")[0]!;
  return LOOKS_PRIVATE.some((r) => r.test(path)) ? REMOVED : path;
}
