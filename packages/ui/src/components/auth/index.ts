// PLAT-01: the signed-out screens every staff-facing app shares (staff and
// field). Each app gives them its own pages at the same paths: /sign-in,
// /forgot-password, /set-password and /two-step.
export { authCall, EMAIL, safeNext, signOut, type AuthResult } from "./auth-call";
export { AuthFrame } from "./auth-frame";
export { ForgotForm } from "./forgot-form";
export { SetPasswordForm } from "./set-password-form";
export { checkSetPasswordLink, type LinkCheck } from "./set-password-link";
export { SignInForm } from "./sign-in-form";
export { SignOutLink } from "./sign-out-link";
export { TwoStepSetup } from "./two-step-setup";
export { lastUse, markUse } from "./last-use";
export { IdleSignOut } from "./idle-sign-out";
export { AppLock } from "./app-lock";
export { ChangeLockCode } from "./change-lock-code";
