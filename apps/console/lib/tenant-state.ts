import type { TenantStatus } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

const TONE: Record<TenantStatus, Tone> = { active: "ok", onboarding: "waiting", suspended: "error", closed: "muted" };

/** An agency's state as words and a tone, never colour alone. */
export const tenantState = (status: TenantStatus) => ({ text: consoleWords.tenantStatus[status], tone: TONE[status] });
