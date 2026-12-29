// D-132: the shared home page parts (`@tendline/ui/home-parts`) with the
// consultant app's link. Today uses these and writes none of its own.
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import * as Parts from "@tendline/ui/home-parts";
import * as Board from "@tendline/ui/today-board";
import type { TodoItem } from "@tendline/ui/home-parts";
import { AlertTriangle, CircleX, Clock } from "@tendline/ui/icons";

export { HomePanelLoading, HomePanels, HomeRows, PANEL_ROWS, TODO_ROWS, type TodoItem } from "@tendline/ui/home-parts";

type NoLink<T> = Omit<T, "link">;

export function HomePanel(props: NoLink<ComponentProps<typeof Parts.HomePanel>>) {
  return <Parts.HomePanel {...props} link={Link} />;
}

export function HomeRow(props: NoLink<ComponentProps<typeof Parts.HomeRow>>) {
  return <Parts.HomeRow {...props} link={Link} />;
}

export function HomeNumber(props: NoLink<ComponentProps<typeof Parts.HomeNumber>>) {
  return <Parts.HomeNumber {...props} link={Link} />;
}

export function HomeTodo(props: NoLink<ComponentProps<typeof Parts.HomeTodo>>) {
  return <Parts.HomeTodo {...props} link={Link} />;
}

/** D-173: a panel and its rows in the look of Today's cards. */
export function TodayPanel(props: NoLink<ComponentProps<typeof Board.BoardPanel>>) {
  return <Board.BoardPanel {...props} link={Link} />;
}

export function TodayRow(props: NoLink<ComponentProps<typeof Board.BoardPanelRow>>) {
  return <Board.BoardPanelRow {...props} link={Link} />;
}

/** A To do job's one button: a plain small button that opens the page where the job is done. */
export function TodoLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="btn btn-sm whitespace-nowrap max-sm:min-h-11">
      {children}
    </Link>
  );
}

/** The icon each tone wears in To do: blocks work now, act soon, on its way. */
export const TODO_ICON: Record<TodoItem["tone"], ReactNode> = {
  error: <CircleX />,
  warning: <AlertTriangle />,
  waiting: <Clock />,
};
