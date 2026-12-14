"use client";
import { useRef, useState } from "react";
import { DateInput, DatePicker } from "@wizeworks/silicaui-react";
import { LOCALES, type Lang } from "@tendline/i18n";

/** A calendar day as the forms and the API send it: yyyy-mm-dd. */
export type IsoDay = string;

/** "2026-12-14" as that day at local midnight, or null when it is not a full day. */
export function dayToDate(day: IsoDay | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A local date as yyyy-mm-dd, or "" for none. */
export function dateToDay(date: Date | null | undefined): IsoDay {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface DateFieldProps {
  /**
   * "type": a date the person knows and types (birthday, the day a paper came in, a paid-on day).
   * "pick": a date chosen from a calendar, mostly one coming up (a last day, a start, a holiday).
   * docs/07-standards/components.md, Dates.
   */
  mode: "type" | "pick";
  /** The person's language: the order of the parts and the words follow it. */
  lang: Lang;
  /** The form name. The form sends yyyy-mm-dd under it, or "" when empty. */
  name?: string;
  /** A controlled day, yyyy-mm-dd ("" for none). */
  value?: IsoDay;
  defaultValue?: IsoDay | null;
  onValueChange?: (day: IsoDay) => void;
  /** Bounds, yyyy-mm-dd, both inclusive. */
  min?: IsoDay;
  max?: IsoDay;
  required?: boolean;
  disabled?: boolean;
  /** Shown on an empty calendar field ("pick"). */
  placeholder?: string;
  /** The element that names the field (its label), and the ones that describe it (hint, error). */
  labelledBy?: string;
  describedBy?: string;
  "aria-label"?: string;
  invalid?: boolean;
  /** The calendar button's id ("pick"), so a label's htmlFor reaches it. */
  id?: string;
  size?: "sm" | "md" | "lg";
  /** The width; full width when left out. */
  className?: string;
}

/**
 * PLAT-08: one date field for every form. Silica's DateInput ("type") or
 * DatePicker ("pick"), plus what a form needs from it: the day posted as
 * yyyy-mm-dd under `name`, `required` checked by the browser like any other
 * field, the label and the error tied to it, and the browser's own focus on a
 * refused field moved to the date. Never use `type="date"`: it looks and works
 * differently in each browser and phone (docs/07-standards/components.md).
 */
export function DateField({
  mode,
  lang,
  name,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  required,
  disabled,
  placeholder,
  labelledBy,
  describedBy,
  "aria-label": ariaLabel,
  invalid,
  id,
  size,
  className,
}: DateFieldProps) {
  const controlled = value !== undefined;
  const [own, setOwn] = useState<IsoDay>(defaultValue ?? "");
  const day = controlled ? value : own;
  const box = useRef<HTMLDivElement>(null);

  function change(date: Date | null) {
    const next = dateToDay(date);
    if (!controlled) setOwn(next);
    onValueChange?.(next);
  }

  // The browser focuses the first refused field when a form is sent: move that to the date itself.
  function focusDate() {
    box.current?.querySelector<HTMLElement>("[tabindex]:not([tabindex='-1']), button")?.focus();
  }

  const locale = LOCALES[lang];
  const low = dayToDate(min);
  const high = dayToDate(max);
  // Only what is set: Silica's props do not take undefined.
  const common = {
    locale,
    onValueChange: change,
    ...(low ? { min: low } : {}),
    ...(high ? { max: high } : {}),
    ...(disabled ? { disabled } : {}),
    ...(size ? { size } : {}),
    ...(invalid ? { color: "error" as const } : {}),
  };
  return (
    <div
      ref={box}
      role="group"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : ariaLabel}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      aria-required={required || undefined}
      className={`relative ${className ?? "w-full"}`}
      data-date-field={mode}
    >
      {mode === "type" ? (
        <DateInput {...common} value={dayToDate(day)} className="w-full min-h-11 sm:min-h-0" />
      ) : (
        <DatePicker {...common} {...(id ? { id } : {})} {...(placeholder ? { placeholder } : {})} value={dayToDate(day)} className="w-full min-h-11 sm:min-h-0" />
      )}
      {name !== undefined && (
        // A text box out of sight, not type=hidden: the browser checks `required` only on boxes it can show.
        <input
          name={name}
          value={day}
          required={required}
          onChange={() => {}}
          onFocus={focusDate}
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
          className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
        />
      )}
    </div>
  );
}
