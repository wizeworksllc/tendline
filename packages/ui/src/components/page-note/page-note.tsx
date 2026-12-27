import type { ComponentProps, ReactNode } from "react";
import { Alert } from "@wizeworks/silicaui-react";
import { AlertTriangle, CircleAlert, CircleCheck, Info } from "../../icons";

/** error: safety, or a mistake to fix. warning: a fact to know first. info: another fact. success: something is done or in order. */
export type PageNoteColor = "error" | "warning" | "info" | "success" | "neutral";

const ICONS = { error: CircleAlert, warning: AlertTriangle, info: Info, neutral: Info, success: CircleCheck };

/**
 * D-158: a message that is part of the page: a safety notice, a mistake next to its form, or a fact about what is on
 * screen. White, with a grey line, or a red one for `error`; the colour is only on its icon. It cannot be dismissed.
 * What needs a look goes in the pill (`useAlerts`), and what just happened in a toast (`useToast`). The one place that
 * uses Silica's Alert, so every note stays the same.
 */
export function PageNote({ color = "neutral", icon, className = "", children, ...rest }: Omit<ComponentProps<typeof Alert>, "color" | "variant" | "size" | "banner" | "dismissible" | "open" | "defaultOpen" | "onOpenChange" | "onDismiss"> & { color?: PageNoteColor; icon?: ReactNode }) {
  const Icon = ICONS[color];
  return (
    <Alert variant="outline" data-tone={color} className={`page-note ${className}`} {...rest}>
      {icon ?? <Icon aria-hidden />}
      {children}
    </Alert>
  );
}
