"use client";
import type { ReactNode, Ref } from "react";
import { FieldDescription, FieldStatus } from "@wizeworks/silicaui-react";

/**
 * PLAT-08: a field's error, tied to its control so a screen reader reads it
 * with the field (Base UI adds its id to the control's aria-describedby), and
 * drawn as Silica's plain status row under the field. Put it inside a Field,
 * after the control, with the Field's `status`. Silica's own `statusMessage`
 * draws a panel joined to the control and names it nowhere.
 */
export function FieldMessage({ children, id }: { children?: ReactNode; /** For a control Base UI does not wire up (a DateField): name it in that control's describedBy. */ id?: string }) {
  if (children == null || children === "") return null;
  return (
    <FieldDescription
      id={id}
      render={(props) => (
        <FieldStatus attached={false} id={props.id} ref={props.ref as Ref<HTMLParagraphElement>}>
          {props.children}
        </FieldStatus>
      )}
    >
      {children}
    </FieldDescription>
  );
}
