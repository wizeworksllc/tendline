// TEN-10: the cookie that holds this browser's support session on the agency's address.
import { SUPPORT_COOKIE } from "@tendline/contracts";

export const SUPPORT_SECURE = process.env.NODE_ENV === "production";
/** Production cookies carry the __Secure- prefix, like the sign-in cookie. */
export const SUPPORT_COOKIE_NAME = SUPPORT_SECURE ? `__Secure-${SUPPORT_COOKIE}` : SUPPORT_COOKIE;
