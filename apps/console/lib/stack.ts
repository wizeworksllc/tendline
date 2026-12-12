// How a cell sits in a Silica table stacked on a narrow pane (stack="lg", below 32rem).

/**
 * A labelled value that takes half the row, label left and value right, so the values
 * form two even columns. A value too long to share the line goes under its label, still
 * on the right. (Not the before: variant: it would reset the label's content.)
 */
export const STACK_PAIR =
  "basis-[calc(50%_-_var(--table-pad-x)/2)] @max-lg:flex @max-lg:flex-wrap @max-lg:justify-end @max-lg:gap-x-2 @max-lg:[&::before]:me-auto!";

/** A labelled cell that takes a line of its own and starts at the left, even when it is the row's last cell. */
export const STACK_LINE = "basis-full ms-0!";
